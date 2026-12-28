import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import { editTrack, P, trackCard } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles, TILE_FIXTURE_URL } from '@/test/tiles';
import type { TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';

// Photos of a shared route: the choice in the dialog «Share route» and the row of the route panel (spec tracks:
// «Choice of photos for a shared route», «Photos of a shared route»). Test names are scenarios of the spec.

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
const dialog = () => page.getByRole('dialog');
const names = (photos: readonly RoutePhoto[] | undefined) => photos?.map(({ file }) => file.slice(5, -4));

async function openDialog({ fetch }: ReturnType<typeof backend>, track: TrackData = ROUTE) {
    let clipboard = '';
    await renderApp(tiles, `#l=O&nktk=${saveNktk(track)}`, {
        fetch,
        tracksOpen: false,
        writeClipboard: async (text) => {
            clipboard = await text;
        },
    });
    await shareRoute();
    return () => clipboard.slice(-22);
}

async function shareRoute() {
    await trackCard().getByRole('button', { name: 'Share' }).click();
    await page.getByRole('menuitem', { name: 'Share route…' }).click();
    await expect.element(page.getByRole('textbox', { name: 'Description' })).toBeVisible();
}

// The photos that a reader of the copied link gets
async function photosOfLink({ stored }: ReturnType<typeof backend>, key: () => string) {
    await dialog().getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(() => stored.has(key())).toBe(true);
    return names(parseNktk(stored.get(key()) ?? '')[0].photos);
}

describe('One way to a link of a track', () => {
    test('Share from the track list', async () => {
        const service = found(PHOTOS);
        let clipboard = '';
        const other = saveNktk({ ...ROUTE, name: 'Other' });
        await renderApp(tiles, `#l=O&nktk=${saveNktk(ROUTE)}/${other}`, {
            fetch: service.fetch,
            writeClipboard: async (text) => {
                clipboard = await text;
            },
        });
        await page.getByRole('button', { name: 'Actions for Omalo → Dartlo' }).click();
        await page.getByRole('menuitem', { name: 'Share route…' }).click();
        await expect.element(dialog().getByRole('list', { name: 'Photos nearby' })).toBeVisible();
        expect(await photosOfLink(service, () => clipboard.slice(-22))).toEqual(NAMES);
        expect(parseNktk(service.stored.get(clipboard.slice(-22)) ?? '')).toHaveLength(1);
        await expect.element(page.getByTestId('track-list')).toBeVisible();
    });

    test('Share from the editor', async () => {
        const service = found(PHOTOS);
        let clipboard = '';
        const { map } = await renderApp(tiles, `#l=O&nktk=${saveNktk(ROUTE)}`, {
            fetch: service.fetch,
            writeClipboard: async (text) => {
                clipboard = await text;
            },
        });
        await editTrack(map, LINE[1]);
        await page.getByRole('button', { name: 'Share track' }).click();
        await page.getByRole('menuitem', { name: 'Share route…' }).click();
        await expect.element(dialog().getByRole('list', { name: 'Photos nearby' })).toBeVisible();
        expect(await photosOfLink(service, () => clipboard.slice(-22))).toEqual(NAMES);
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
    });
});

describe('Choice of photos for a shared route', () => {
    test('Author removes a photo', async () => {
        const service = found(PHOTOS);
        const key = await openDialog(service);
        const photos = dialog().getByRole('list', { name: 'Photos nearby' });
        await expect.element(photos).toBeVisible();
        expect(photos.getByRole('listitem').all()).toHaveLength(4);
        await photos.getByRole('button', { name: 'Remove Bridge' }).click();
        await expect.poll(() => photos.getByRole('listitem').all()).toHaveLength(3);
        expect(await photosOfLink(service, key)).toEqual(['Omalo', 'Tower', 'Dartlo']);
    });

    test('One good photo', async () => {
        const service = found(PHOTOS.slice(0, 1));
        const key = await openDialog(service);
        const photos = dialog().getByRole('list', { name: 'Photos nearby' });
        await expect.element(photos.getByRole('button', { name: 'Remove Omalo' })).toBeVisible();
        expect(await photosOfLink(service, key)).toEqual(['Omalo']);
    });

    test('No good photo', async () => {
        const drop = { file: 'a/ab/Alpacas.jpg', lat: 42.36, lng: 45.63, author: 'Ann', licence: 'CC BY 4.0' };
        const service = found([drop]);
        const key = await openDialog(service);
        await expect.poll(() => service.searches.length).toBe(1);
        await expect.poll(() => dialog().getByRole('status').query()).toBeNull();
        expect(dialog().getByRole('list', { name: 'Photos nearby' }).query()).toBeNull();
        expect(await photosOfLink(service, key)).toBeUndefined();
    });

    test('Commons does not answer', async () => {
        const service = backend(null);
        const key = await openDialog(service);
        await expect.poll(() => service.searches.length).toBe(1);
        await expect.poll(() => dialog().getByRole('status').query()).toBeNull();
        expect(page.getByRole('alert').query()).toBeNull();
        expect(await photosOfLink(service, key)).toBeUndefined();
    });

    test('Photos were chosen before', async () => {
        const service = found([]);
        const key = await openDialog(service, { ...ROUTE, photos: PHOTOS.slice(1) });
        const photos = dialog().getByRole('list', { name: 'Photos nearby' });
        await expect.element(photos.getByRole('button', { name: 'Remove Tower' })).toBeVisible();
        expect(await photosOfLink(service, key)).toEqual(['Bridge', 'Tower', 'Dartlo']);
        expect(service.searches).toEqual([]);
    });

    test('Line changed after the choice', async () => {
        const service = found([]);
        await openDialog(service, { ...ROUTE, photos: PHOTOS });
        await userEvent.keyboard('{Escape}');
        await expect.poll(() => dialog().query()).toBeNull();
        await trackCard().getByRole('button', { name: 'More' }).click();
        await page.getByRole('menuitem', { name: 'Reverse' }).click();
        await shareRoute();
        await expect.poll(() => service.searches.length).toBeGreaterThan(0);
        expect(dialog().getByRole('list', { name: 'Photos nearby' }).query()).toBeNull();
    });
});

describe('Photos of a shared route', () => {
    const panel = () => page.getByRole('complementary', { name: 'Shared route' });
    const row = () => panel().getByRole('list', { name: 'Photos nearby' });
    const viewer = () => page.getByRole('dialog');

    beforeEach(async () => {
        const service = found([]);
        service.stored.set(KEY, saveNktk({ ...ROUTE, photos: PHOTOS }));
        await renderApp(tiles, `#l=O&nktl=${KEY}`, { fetch: service.fetch, tracksOpen: false });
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
        await userEvent.keyboard('{ArrowRight}');
        await expect.element(viewer().getByText('3 / 4')).toBeVisible();
        await userEvent.keyboard('{ArrowLeft}');
        await userEvent.keyboard('{ArrowLeft}');
        await expect.element(viewer().getByText('1 / 4')).toBeVisible();
        await viewer().getByRole('button', { name: 'Close' }).click();
        await expect.poll(() => viewer().query()).toBeNull();
    });

    test('Place of a photo', async () => {
        const dot = page.getByTestId('photo-point');
        expect(dot.query()).toBeNull();
        await row().getByRole('button').nth(1).hover();
        await expect.element(dot).toBeVisible();
        await userEvent.hover(panel().getByRole('heading').first());
        await expect.poll(() => dot.query()).toBeNull();
    });
});
