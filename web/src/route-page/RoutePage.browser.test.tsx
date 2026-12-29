import type { LineString } from 'geojson';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { click, editPanel, features, finishEdit, idle, newTrack, P, pressEscape, routePage } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { toGpx } from '@/tracks/export';
import type { LatLng, TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import { trackKey } from '@/tracks/share';
import { TRACK_LINES } from '@/tracks/style';

// The page of a route in App on a real map (spec route-page). Test names are scenarios of the spec. The addresses, the
// uploads and the photo choice without a map are in controller.test.ts.

let tiles: FixtureTiles;

const WINDOW = [1280, 720] as const;

beforeEach(async () => {
    localStorage.clear();
    tiles = fixtureTiles();
    await page.viewport(...WINDOW);
});

afterEach(async () => {
    await cleanup();
    await page.viewport(...WINDOW);
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

// far from the default place of the map: the test sees that the map goes to the route
const LINE = [P(42.36, 45.63), P(42.38, 45.6), P(42.4, 45.61), P(42.43, 45.57)];
const SPRING = { ...LINE[1], name: 'Spring by the bridge' };
const ROUTE: TrackData = {
    name: 'Omalo → Dartlo',
    segments: [LINE],
    points: [SPRING],
    description: 'Steep at the start.\nTake water.',
};
const PLAIN: TrackData = { ...ROUTE, description: undefined };

// The storage of the links and the elevation service: the elevation is (latitude − 42) × 5000, 1800 → 2150 m
function backend(...tracks: TrackData[]) {
    const body = tracks.map((track) => saveNktk(track)).join('/');
    const stored = new Map([[trackKey(body), body]]);
    const requests: string[] = [];
    const down = { storage: false, elevations: false };
    const fetchStub: typeof fetch = async (input, init) => {
        const url = String(input);
        requests.push(url);
        if (url === config.elevationsServer) {
            if (down.elevations) {
                return new Response(null, { status: 500 });
            }
            const rows = String(init?.body)
                .split('\n')
                .map((row) => ((Number.parseFloat(row) - 42) * 5000).toFixed(2));
            return new Response(rows.join('\n'));
        }
        if (url.startsWith(`${config.tracksStorageServer}/card/`)) {
            return new Response();
        }
        if (!url.startsWith(`${config.tracksStorageServer}/track/`)) {
            throw new TypeError(`no network in tests: ${url}`);
        }
        if (down.storage) {
            return new Response(null, { status: 500 });
        }
        const key = url.slice(url.lastIndexOf('/') + 1);
        if (init?.method === 'POST') {
            stored.set(key, String(init.body));
            return new Response();
        }
        const found = stored.get(key);
        return found === undefined ? new Response(null, { status: 404 }) : new Response(found);
    };
    return { fetch: fetchStub, stored, requests, down, key: trackKey(body) };
}

type Options = Parameters<typeof renderApp>[2];
const SHOWN = { tracksOpen: false, routePage: true };

// a received route: the page of its link
const open = (tracks: TrackData[], options: Options = {}) => {
    const { fetch, key } = backend(...tracks);
    return renderApp(tiles, '#l=O', { fetch, path: `/r/${key}`, ...SHOWN, ...options });
};
// an own route: a track without a link to the storage
const openOwn = (track: TrackData, options: Options = {}) =>
    renderApp(tiles, `#l=O&nktk=${saveNktk(track)}`, { fetch: backend().fetch, ...SHOWN, ...options });

const button = (name: string) => routePage().getByRole('button', { name, exact: true });
const heading = (name: string) => routePage().getByRole('heading', { name, exact: true });
const figure = (label: string) => routePage().getByText(label, { exact: true });
const description = () => routePage().getByRole('textbox', { name: 'Description' });
const menuItem = (name: string) => page.getByRole('menuitem', { name, exact: true });
const row = (name: string) => page.getByRole('list', { name: 'Tracks' }).getByRole('button', { name, exact: true });
const pathKey = () => /^\/r\/([\w-]{22})$/u.exec(location.pathname)?.[1];
const gpxFile = (name: string, line: LatLng[]) => new File([toGpx(name, [line], [])], `${name}.gpx`);

async function openFiles(...files: File[]) {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    await userEvent.upload(input as HTMLInputElement, files);
}

describe('Page opens', () => {
    test('Page from the map', async () => {
        const { map } = await renderApp(tiles, `#m=12/42.39/45.6&l=O&nktk=${saveNktk(PLAIN)}`, {
            fetch: backend().fetch,
            tracksOpen: false,
        });
        await click(map, LINE[2]);
        await expect.element(heading(ROUTE.name)).toBeVisible();
        expect(pathKey()).toBe(trackKey(saveNktk(PLAIN)));
    });

    test('Page from the list', async () => {
        await renderApp(tiles, `#m=5/10/10&l=O&nktk=${saveNktk(PLAIN)}`, { fetch: backend().fetch });
        await row(ROUTE.name).click();
        await expect.element(heading(ROUTE.name)).toBeVisible();
    });

    test('Page of one file', async () => {
        const { map } = await renderApp(tiles, '#l=O', { fetch: backend().fetch, tracksOpen: false });
        await openFiles(gpxFile('hike', LINE));
        await expect.element(heading('hike.gpx')).toBeVisible();
        await expect.poll(() => map.getCenter().lat).toBeCloseTo(42.39, 0);
    });

    test('Several files', async () => {
        await renderApp(tiles, '#l=O', { fetch: backend().fetch });
        await openFiles(gpxFile('one', LINE), gpxFile('two', LINE.slice(1)));
        await expect.element(row('two.gpx')).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
        expect(location.pathname).not.toMatch(/^\/r\//u);
    });

    test('Page after an edit', async () => {
        const { map } = await renderApp(tiles, '#m=12/42.39/45.6&l=O', { fetch: backend().fetch, tracksOpen: false });
        await newTrack(map, [LINE[0], LINE[2]]);
        await finishEdit();
        await expect.element(button('Edit')).toBeVisible();
        await expect.element(editPanel()).not.toBeInTheDocument();
        expect(pathKey()).toBeDefined();
    });

    test('Download after a new track', async () => {
        const { map } = await renderApp(tiles, '#m=12/42.39/45.6&l=O', { fetch: backend().fetch, tracksOpen: false });
        await newTrack(map, [LINE[0], LINE[2]]);
        expect(
            editPanel()
                .getByRole('button', { name: /save|download|gpx/i })
                .query(),
        ).toBeNull();
        await finishEdit();
        await expect.element(button('GPX')).toBeVisible();
    });

    test('Download after an edit', async () => {
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        try {
            await openOwn(PLAIN);
            await button('Edit').click();
            await expect.element(editPanel()).toBeVisible();
            await finishEdit();
            await button('GPX').click();
            await expect.poll(() => saved).toEqual([`${ROUTE.name}.gpx`]);
        } finally {
            vi.restoreAllMocks();
        }
    });

    test('Restored tracks', async () => {
        const autosave = memoryAutosave();
        await openOwn(PLAIN, { autosave });
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Dartlo');
        await cleanup();
        await renderApp(tiles, '#m=12/42.39/45.6&l=O', { autosave, fetch: backend().fetch, routePage: true });
        await expect.element(row(ROUTE.name)).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
    });
});

describe('Content of the page', () => {
    test('Numbers of the page', async () => {
        // 0.009° of latitude is 1.00 km, and the elevation there is 45 m higher
        await openOwn({ name: 'Climb', segments: [[P(42.36, 45.6), P(42.369, 45.6)]], points: [] });
        await expect.element(figure('Length')).toBeVisible();
        const figures = page.getByTestId('route-figures');
        await expect.element(figures.getByText('1.00 km')).toBeVisible();
        await expect.element(figures.getByText('45 m')).toBeVisible();
        await expect.element(figures.getByText('1845 m')).toBeVisible();
    });

    test('Numbers of a routed track', async () => {
        localStorage.setItem('nakarte-web:routing-activity', 'hiking');
        const router = fakeRouter();
        const { map } = await renderApp(tiles, '#m=12/42.39/45.6&l=O', {
            fetch: backend().fetch,
            router,
            tracksOpen: false,
        });
        await newTrack(map, [LINE[0], LINE[2]]);
        await expect.poll(() => router.live()).toHaveLength(1);
        router.live()[0].resolve([LINE[1]], { ascent: 600, descent: 431, time: 12_104 });
        await finishEdit();
        await expect.element(routePage().getByText('~3 h 20 min · Hiking')).toBeVisible();
    });

    test('No elevation data', async () => {
        const { fetch, down } = backend();
        down.elevations = true;
        await openOwn(PLAIN, { fetch });
        await expect.element(button('Retry')).toBeVisible();
        await expect.element(figure('Length')).toBeVisible();
        await expect.element(figure('Ascent')).not.toBeInTheDocument();
        down.elevations = false;
        await button('Retry').click();
        await expect.element(figure('Ascent')).toBeVisible();
    });

    test('Point of the route', async () => {
        const { map } = await openOwn(ROUTE);
        await routePage()
            .getByRole('button', { name: /^Spring by the bridge/ })
            .click();
        await expect.poll(() => map.getZoom()).toBe(14);
        const at = map.project(SPRING);
        // in the part of the map that the page does not cover
        expect(at.x).toBeGreaterThan(routePage().element().getBoundingClientRect().right);
        expect(at.x).toBeLessThan(WINDOW[0]);
    });
});

describe('Own and received routes', () => {
    test('Open a short link', async () => {
        await open([ROUTE]);
        await expect.element(heading(ROUTE.name)).toBeVisible();
        await new Promise((resolve) => setTimeout(resolve, 500));
        expect(pathKey()).toBe(trackKey(saveNktk(ROUTE)));
        expect(location.hash).not.toContain('nktl');
    });

    test('Received route', async () => {
        await open([ROUTE]);
        await expect.element(heading(ROUTE.name)).toBeVisible();
        await expect.element(page.getByTestId('save-bookmark')).toHaveAttribute('aria-label', 'Save to your account');
        await expect.element(button('Edit')).not.toBeInTheDocument();
        await expect.element(routePage().getByText(/Steep at the start\./)).toBeVisible();
        await routePage()
            .getByText(/Steep at the start\./)
            .click();
        await expect.element(description()).not.toBeInTheDocument();
        await button('More').click();
        await expect.element(menuItem('Edit a copy')).toBeVisible();
    });

    test('Edit a copy', async () => {
        const { key } = backend(ROUTE);
        await open([ROUTE]);
        await button('More').click();
        await menuItem('Edit a copy').click();
        await expect.element(editPanel()).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
        await finishEdit();
        // now the route is mine
        await expect.element(button('Edit')).toBeVisible();
        expect(pathKey()).toBe(key);
    });

    test('Delete from the page', async () => {
        await openOwn(PLAIN);
        await button('More').click();
        // elements() does not wait: without this it can read the menu before the menu opens
        await expect.element(menuItem('Delete')).toBeVisible();
        const items = page.getByRole('menuitem').elements();
        expect(items.at(-1)?.textContent).toBe('Delete');
        await menuItem('Delete').click();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.poll(() => location.hash).toMatch(/m=/);
        await page.getByRole('button', { name: 'Undo' }).click();
        await openTracks();
        await expect.element(row(ROUTE.name)).toBeVisible();
    });
});

describe('Description', () => {
    test('Write a description', async () => {
        const { fetch, stored } = backend();
        await openOwn(PLAIN, { fetch });
        const before = pathKey();
        await button('Add a description').click();
        await description().fill('Steep at the start.\nTake water.');
        await button('Save').click();
        await expect.element(description()).not.toBeInTheDocument();
        await expect.element(routePage().getByText(/Take water\./)).toBeVisible();
        await expect.poll(pathKey).not.toBe(before);
        await expect.poll(() => stored.get(pathKey() ?? ''), { timeout: 4000 }).toBeDefined();
        expect(parseNktk(stored.get(pathKey() ?? '') ?? '')[0].description).toBe(ROUTE.description);
    });

    test('Cancel a description', async () => {
        await openOwn(ROUTE);
        for (const leave of [() => button('Cancel').click(), () => userEvent.keyboard('{Escape}')]) {
            await routePage()
                .getByText(/Take water\./)
                .click();
            await description().fill('Other text');
            await leave();
            await expect.element(routePage().getByText(/Take water\./)).toBeVisible();
        }
        // Escape in the field does not close the page
        await expect.element(heading(ROUTE.name)).toBeVisible();
    });

    test('Open field on leave', async () => {
        const autosave = memoryAutosave();
        await openOwn(PLAIN, { autosave });
        await button('Add a description').click();
        await description().fill('Take water');
        await button('Back to the map').click();
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Take water');
    });

    test('HTML in a description', async () => {
        await open([{ ...ROUTE, description: '<b>steep</b>' }]);
        await expect.element(routePage().getByText('<b>steep</b>')).toBeVisible();
        expect(routePage().element().querySelector('b')).toBeNull();
    });
});

describe('Return to the map', () => {
    test('Back to the map', async () => {
        const { map } = await renderApp(tiles, `#m=9/42/44&l=O&nktk=${saveNktk(PLAIN)}`, { fetch: backend().fetch });
        await idle(map);
        const { lat, lng } = map.getCenter();
        const zoom = map.getZoom();
        await row(ROUTE.name).click();
        await expect.poll(() => map.getZoom()).not.toBe(zoom);
        history.back();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.poll(() => map.getZoom()).toBeCloseTo(zoom, 1);
        expect(map.getCenter().lat).toBeCloseTo(lat, 2);
        expect(map.getCenter().lng).toBeCloseTo(lng, 2);
        history.forward();
        await expect.element(heading(ROUTE.name)).toBeVisible();
    });

    test('Escape closes the page, not the page behind a menu', async () => {
        await openOwn(PLAIN);
        await button('More').click();
        await expect.element(menuItem('Delete')).toBeVisible();
        await userEvent.keyboard('{Escape}');
        await expect.element(menuItem('Delete')).not.toBeInTheDocument();
        await expect.element(heading(ROUTE.name)).toBeVisible();
        pressEscape();
        await expect.element(routePage()).not.toBeInTheDocument();
    });
});

describe('Link of the page', () => {
    test('Storage does not answer', async () => {
        const { fetch, down } = backend();
        down.storage = true;
        await openOwn(PLAIN, { fetch });
        await expect.element(routePage().getByText('The link does not work yet')).toBeVisible();
        down.storage = false;
        await button('Try again').click();
        await expect.element(routePage().getByText('The link does not work yet')).not.toBeInTheDocument();
        await expect.element(button('Edit')).toBeVisible();
    });

    test('Copy the link', async () => {
        const writeClipboard = vi.fn(async (text: Promise<string>) => void (await text));
        const { fetch, stored } = backend();
        await openOwn(PLAIN, { fetch, writeClipboard });
        expect(button('Share').query()).toBeNull();
        await button('Copy link').click();
        await expect.element(page.getByText('Link copied')).toBeVisible();
        const link = await writeClipboard.mock.calls[0][0];
        expect(link).toBe(`${location.origin}/r/${pathKey()}`);
        expect(stored.has(pathKey() ?? '')).toBe(true);
    });

    test('Share sheet', async () => {
        const shareSheet = vi.fn(async () => {});
        await openOwn(PLAIN, { shareSheet });
        expect(button('Copy link').query()).toBeNull();
        await button('Share').click();
        await expect
            .poll(() => shareSheet.mock.calls)
            .toEqual([[{ title: ROUTE.name, url: `${location.origin}/r/${pathKey()}` }]]);
        expect(page.getByText('Link copied').query()).toBeNull();
    });

    test('Unknown key', async () => {
        await renderApp(tiles, '#l=O', { fetch: backend().fetch, path: '/r/abcdefghij_KLMNOP-1234', ...SHOWN });
        await expect.element(routePage().getByText('Route not found')).toBeVisible();
        await button('Open the map').click();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.poll(() => location.hash).toMatch(/m=/);
        expect(location.pathname).toBe('/');
    });

    test('Storage is down', async () => {
        const { fetch, down, key } = backend(ROUTE);
        down.storage = true;
        await renderApp(tiles, '#l=O', { fetch, path: `/r/${key}`, ...SHOWN });
        await expect.element(routePage().getByText('The route did not load')).toBeVisible();
        down.storage = false;
        await button('Try again').click();
        await expect.element(heading(ROUTE.name)).toBeVisible();
    });

    test('Stored string with several tracks', async () => {
        await open([ROUTE, { ...ROUTE, name: 'Second' }]);
        await openTracks();
        await expect.element(row('Second')).toBeVisible();
        await expect.element(row(ROUTE.name)).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
    });
});

describe('Place of the page', () => {
    const inside = (map: { project(at: LatLng): { x: number; y: number } }) => LINE.map((at) => map.project(at));

    test('Route next to the page', async () => {
        const { map } = await open([ROUTE]);
        const { right } = routePage().element().getBoundingClientRect();
        expect(features<LineString>(map, TRACK_LINES)).not.toHaveLength(0);
        for (const { x, y } of inside(map)) {
            expect(x).toBeGreaterThan(right);
            expect(x).toBeLessThan(WINDOW[0]);
            expect(y).toBeGreaterThan(0);
            expect(y).toBeLessThan(WINDOW[1]);
        }
        for (const name of ['.maplibregl-ctrl-scale', '.maplibregl-ctrl-attrib']) {
            expect(document.querySelector(name)?.getBoundingClientRect().left).toBeGreaterThan(right);
        }
    });

    // MapLibre sends load only after all tiles of the start view: the map must not wait for it
    test('Slow tiles of the start view: the map is at the route before they come', async () => {
        const release = tiles.hold(/./);
        const opened = open([ROUTE]);
        await expect.element(heading(ROUTE.name)).toBeVisible();
        release();
        const { map } = await opened;
        expect(map.getCenter().lat).toBeCloseTo(42.39, 0);
    });

    test('Page on a phone', async () => {
        await page.viewport(390, 700);
        const { map } = await open([ROUTE]);
        const top = () => routePage().element().getBoundingClientRect().top;
        await expect.poll(() => Math.abs(top() / 700 - 0.38)).toBeLessThan(0.05);
        for (const { x, y } of inside(map)) {
            expect(x).toBeGreaterThan(0);
            expect(x).toBeLessThan(390);
            expect(y).toBeGreaterThan(0);
            expect(y).toBeLessThan(top());
        }
        const half = top();
        await button('Resize the panel').click();
        await expect.poll(() => Math.abs(top() - half)).toBeGreaterThan(100);
    });

    test('Full map on a phone', async () => {
        await page.viewport(390, 700);
        await open([ROUTE]);
        await page.getByRole('button', { name: 'Full-screen map' }).click();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.element(page.getByRole('button', { name: 'All layers' })).toBeVisible();
        await page.getByRole('button', { name: 'Close the full-screen map' }).click();
        await expect.element(heading(ROUTE.name)).toBeVisible();
    });
});
