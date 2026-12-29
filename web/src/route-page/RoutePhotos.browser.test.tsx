import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import type { PlanRouteView } from '@/route-3d/context';
import { P, routePage } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles, TILE_FIXTURE_URL } from '@/test/tiles';
import type { TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';

// Photos on the page of a route: the search, the choice of the author and the view (spec route-page, «Photos on the
// page»). Test names are scenarios of the spec.

// An <img> goes past the stubs of the network, so each photo is the tile of the fixture. The addresses themselves are
// checked in tracks/photos.test.ts.
vi.mock('@/tracks/photos', async (original) => ({
    ...(await original<typeof import('@/tracks/photos')>()),
    photoUrl: () => TILE_FIXTURE_URL,
}));

const KEY = 'aaaaaaaaaaaaaaaaaaaaaa';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const LINE = [P(42.36, 45.63), P(42.38, 45.6), P(42.4, 45.61), P(42.43, 45.57)];
const ROUTE: TrackData = { name: 'Omalo → Dartlo', color: 1, segments: [LINE], points: [] };
const NAMES = ['Omalo', 'Bridge', 'Tower', 'Dartlo'];
const PHOTOS: RoutePhoto[] = LINE.map(({ lat, lng }, index) => ({
    file: `a/ab/${NAMES[index]}.jpg`,
    lat,
    lng,
    author: `Author ${index + 1}`,
    licence: 'CC BY-SA 4.0',
}));

let tiles: FixtureTiles;

beforeEach(async () => {
    localStorage.clear();
    tiles = fixtureTiles();
    await page.viewport(1280, 720);
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

const commonsPages = (photos: RoutePhoto[]) =>
    photos.map(({ file, lat, lng, author, licence }) => ({
        coordinates: [{ lat, lon: lng }],
        imageinfo: [
            {
                width: 4000,
                height: 3000,
                mime: 'image/jpeg',
                url: `https://upload.wikimedia.org/wikipedia/commons/${file}`,
                thumburl: TILE_FIXTURE_URL,
                extmetadata: {
                    Artist: { value: author },
                    LicenseShortName: { value: licence },
                    Categories: { value: 'Views of the valley' },
                },
            },
        ],
    }));

// The storage of links and Commons with one answer for each request; null — Commons is down
function backend(answer: unknown) {
    const stored = new Map<string, string>();
    const searches: string[] = [];
    const fetchStub: typeof fetch = async (input, init) => {
        const url = String(input);
        if (url.startsWith(COMMONS)) {
            searches.push(url);
            return answer === null ? new Response(null, { status: 503 }) : Response.json(answer);
        }
        if (url === config.elevationsServer) {
            return new Response(
                String(init?.body)
                    .split('\n')
                    .map(() => '2000')
                    .join('\n'),
            );
        }
        if (!url.startsWith(`${config.tracksStorageServer}/track/`)) {
            throw new TypeError(`no network in tests: ${url}`);
        }
        const key = url.slice(url.lastIndexOf('/') + 1);
        if (init?.method === 'POST') {
            stored.set(key, String(init.body));
            return new Response();
        }
        const body = stored.get(key);
        return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
    };
    return { fetch: fetchStub, stored, searches };
}

// The search takes `geosearch`, the request for the images takes `pages`
const found = (photos: RoutePhoto[]) =>
    backend({
        query: {
            pages: commonsPages(photos),
            geosearch: photos.map(({ file, lat, lng }, pageid) => ({
                pageid,
                title: `File:${file.slice(5)}`,
                lat,
                lon: lng,
                dist: 0,
            })),
        },
    });
const names = (photos: readonly RoutePhoto[] | undefined) => photos?.map(({ file }) => file.slice(5, -4));
const row = () => routePage().getByRole('list', { name: 'Photos nearby' });
const viewer = () => page.getByRole('dialog');
const viewerButton = (name: string) => viewer().getByRole('button', { name });

// the page of an own route
const openOwn = ({ fetch }: ReturnType<typeof backend>, track: TrackData = ROUTE) =>
    renderApp(tiles, `#l=O&nktk=${saveNktk(track)}`, { fetch, tracksOpen: false, routePage: true });

// the page of a link that somebody else made
async function openLink(track: TrackData, service = found([]), planRouteView?: PlanRouteView) {
    service.stored.set(KEY, saveNktk(track));
    await renderApp(tiles, '#l=O', {
        fetch: service.fetch,
        path: `/r/${KEY}`,
        tracksOpen: false,
        routePage: true,
        planRouteView,
    });
    await expect.element(routePage().getByRole('heading', { name: track.name })).toBeVisible();
    return service;
}

const pathKey = () => location.pathname.slice('/r/'.length);

// The photos that a reader of the link in the address bar gets
async function photosOfLink({ stored }: ReturnType<typeof backend>) {
    await expect.poll(() => stored.has(pathKey()), { timeout: 5000 }).toBe(true);
    return names(parseNktk(stored.get(pathKey()) ?? '')[0].photos);
}

// a plan of a 3D view that always has a picture (the real one is in route-3d/RouteView3d.browser.test.tsx)
const planned = () =>
    vi.fn<PlanRouteView>(async () => async ({ width, height }) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        return { canvas, attribution: 'Relief' };
    });
const view = () => routePage().getByRole('img', { name: `3D view of ${ROUTE.name}` });

describe('3D view of a route', () => {
    test('Route without photos', async () => {
        for (const [width, height] of [
            [1280, 720],
            [390, 844],
        ] as const) {
            await page.viewport(width, height);
            await openLink(ROUTE, found([]), planned());
            await expect.element(view()).toBeVisible();
            const box = view().element().getBoundingClientRect();
            expect(box.height).toBeCloseTo(box.width / 2, 0);
            await cleanup();
        }
    });

    test('Route with one found photo', async () => {
        await openLink(ROUTE, found(PHOTOS.slice(0, 1)), planned());
        await expect.element(view()).toBeVisible();
        expect(row().getByRole('button').all()).toHaveLength(1);
    });

    test('Route with two photos', async () => {
        const plan = planned();
        await openLink({ ...ROUTE, photos: PHOTOS.slice(0, 2) }, found([]), plan);
        await expect.element(view()).toBeVisible();
        expect(row().getByRole('button').all()).toHaveLength(2);
        expect(row().element().getBoundingClientRect().bottom).toBeLessThan(
            view().element().getBoundingClientRect().top,
        );
        expect(plan.mock.calls[0][0]).toHaveLength(1);
    });

    test('Route with three photos', async () => {
        const plan = planned();
        await openLink(ROUTE, found(PHOTOS.slice(0, 3)), plan);
        await expect.element(row()).toBeVisible();
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(plan).not.toHaveBeenCalled();
    });

    test('Photo search fails', async () => {
        await openLink(ROUTE, backend(null), planned());
        await expect.element(view()).toBeVisible();
    });
});

describe('Choice of photos', () => {
    test('Author removes a photo', async () => {
        const service = found(PHOTOS);
        await openOwn(service);
        await expect.element(row()).toBeVisible();
        expect(row().getByRole('button').all()).toHaveLength(4);
        // the found photos are not in the link
        expect(await photosOfLink(service)).toBeUndefined();
        const before = pathKey();
        await row().getByRole('button').nth(NAMES.indexOf('Bridge')).click();
        await viewerButton('Remove photo').click();
        await expect.element(viewer().getByText('2 / 3')).toBeVisible();
        await viewerButton('Close').click();
        expect(row().getByRole('button').all()).toHaveLength(3);
        await expect.poll(pathKey).not.toBe(before);
        expect(await photosOfLink(service)).toEqual(NAMES.filter((name) => name !== 'Bridge'));
        await page.getByRole('button', { name: 'Undo' }).click();
        await expect.poll(() => row().getByRole('button').all()).toHaveLength(4);
    });

    test('Author removes all photos', async () => {
        const service = found(PHOTOS.slice(0, 3));
        await openOwn(service);
        await expect.element(row()).toBeVisible();
        await row().getByRole('button').first().click();
        for (let left = 3; left > 0; left -= 1) {
            await expect.element(viewer().getByText(`1 / ${left}`)).toBeVisible();
            await viewerButton('Remove photo').click();
        }
        // the toast with Undo is a dialog too
        await expect.element(viewerButton('Remove photo')).not.toBeInTheDocument();
        await expect.element(row()).not.toBeInTheDocument();
        await expect.poll(() => photosOfLink(service), { timeout: 5000 }).toEqual([]);
        const body = service.stored.get(pathKey()) ?? '';
        await cleanup();
        const reader = await openLink(parseNktk(body)[0], found(PHOTOS));
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(row().query()).toBeNull();
        expect(reader.searches).toEqual([]);
    });

    test('One good photo', async () => {
        await openOwn(found(PHOTOS.slice(0, 1)));
        await expect.element(row()).toBeVisible();
        expect(row().getByRole('button').elements()).toHaveLength(1);
    });

    test('No good photo', async () => {
        const drop = { file: 'a/ab/Alpacas.jpg', lat: 42.36, lng: 45.63, author: 'Ann', licence: 'CC BY 4.0' };
        const service = found([drop]);
        await openOwn(service);
        // no request for the details follows: no file passes the choice by its name
        await expect.poll(() => service.searches.length, { timeout: 5000 }).toBe(1);
        await expect.poll(() => page.getByTestId('photos-searching').query(), { timeout: 5000 }).toBeNull();
        expect(row().query()).toBeNull();
    });

    test('Commons does not answer', async () => {
        const service = backend(null);
        await openOwn(service);
        await expect.poll(() => service.searches.length).toBe(1);
        await expect.poll(() => page.getByTestId('photos-searching').query()).toBeNull();
        expect(row().query()).toBeNull();
        expect(page.getByRole('alert').query()).toBeNull();
    });

    test('Photos were chosen before', async () => {
        const service = found([]);
        await openOwn(service, { ...ROUTE, photos: PHOTOS.slice(1) });
        await expect.element(row()).toBeVisible();
        expect(await photosOfLink(service)).toEqual(names(PHOTOS.slice(1)));
        expect(service.searches).toEqual([]);
    });

    test('Line changed after the choice', async () => {
        const service = found([]);
        await openOwn(service, { ...ROUTE, photos: PHOTOS });
        await expect.element(row()).toBeVisible();
        await routePage().getByRole('button', { name: 'More' }).click();
        await page.getByRole('menuitem', { name: 'Reverse' }).click();
        await expect.poll(() => service.searches.length).toBeGreaterThan(0);
        await expect.element(row()).not.toBeInTheDocument();
    });
});

describe('Photos of a received route', () => {
    beforeEach(async () => {
        await openLink({ ...ROUTE, photos: PHOTOS });
        await expect.element(row()).toBeVisible();
    });

    test('Link with photos', async () => {
        expect(row().getByRole('button').all()).toHaveLength(4);
    });

    test('Photo in full size', async () => {
        await row().getByRole('button').nth(1).click();
        await expect.element(viewer().getByText('Author 2')).toBeVisible();
        await expect.element(viewer().getByText('2 / 4')).toBeVisible();
        await expect.element(viewer().getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible();
        // the dialog takes the focus after a frame; a key before that goes to the page
        await expect.poll(() => viewer().element().contains(document.activeElement)).toBe(true);
        await userEvent.keyboard('{ArrowRight}');
        await expect.element(viewer().getByText('3 / 4')).toBeVisible();
        await userEvent.keyboard('{ArrowLeft}');
        await userEvent.keyboard('{ArrowLeft}');
        await expect.element(viewer().getByText('1 / 4')).toBeVisible();
        // only the author takes photos away
        expect(viewerButton('Remove photo').query()).toBeNull();
        await viewerButton('Close').click();
        await expect.poll(() => viewer().query()).toBeNull();
    });

    test('Many photos', async () => {
        const many = [...PHOTOS, ...PHOTOS.map((photo) => ({ ...photo, file: photo.file.replace('.jpg', ' 2.jpg') }))];
        for (const [width, height] of [
            [1280, 720],
            [390, 844],
        ] as const) {
            await cleanup();
            await page.viewport(width, height);
            await openLink({ ...ROUTE, photos: many });
            await expect.element(row()).toBeVisible();
            const buttons = row().getByRole('button');
            expect(buttons.all()).toHaveLength(5);
            const [first, second] = buttons.elements().map((element) => element.getBoundingClientRect());
            expect(first.height).toBeGreaterThan(second.height * 1.9);
            await expect.element(buttons.nth(4)).toHaveTextContent('+3');
            await buttons.nth(4).click();
            await expect.element(viewer().getByText('5 / 8')).toBeVisible();
        }
    });

    test('Place of a photo', async () => {
        const dot = page.getByTestId('photo-point');
        expect(dot.query()).toBeNull();
        // the figures of the heights move the photos down, away from the mouse
        await expect.element(routePage().getByText('Highest')).toBeVisible();
        await row().getByRole('button').nth(1).hover();
        await expect.element(dot).toBeVisible();
        await userEvent.hover(routePage().getByRole('heading').first());
        await expect.poll(() => dot.query()).toBeNull();
    });
});
