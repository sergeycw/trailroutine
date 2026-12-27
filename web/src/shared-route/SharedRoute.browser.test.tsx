import type { LineString } from 'geojson';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import { editPanel, features, P, trackCard } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import type { LatLng, TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import { TRACK_LINES } from '@/tracks/style';

// The dialog «Share route» and the panel of a shared route in App on a real map (spec tracks: «Description of a shared
// route», «Route panel of a link», «Actions of the route panel», «Place of the route panel»). Test names are scenarios
// of the spec.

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

const KEY = 'aaaaaaaaaaaaaaaaaaaaaa';
// far from the default place of the map: the test sees that the map goes to the route
const LINE = [P(42.36, 45.63), P(42.38, 45.6), P(42.4, 45.61), P(42.43, 45.57)];
const SPRING = { ...LINE[1], name: 'Spring by the bridge' };
const ROUTE: TrackData = {
    name: 'Omalo → Dartlo',
    segments: [LINE],
    points: [SPRING],
    description: 'Steep at the start.\nTake water.',
};

// The storage of the links and the elevation service: the elevation is (latitude − 42) × 5000, 1800 → 2150 m
function backend(...tracks: TrackData[]) {
    const stored = new Map([[KEY, tracks.map((track) => saveNktk(track)).join('/')]]);
    const fetchStub: typeof fetch = async (input, init) => {
        const url = String(input);
        if (url === config.elevationsServer) {
            const rows = String(init?.body)
                .split('\n')
                .map((row) => ((Number.parseFloat(row) - 42) * 5000).toFixed(2));
            return new Response(rows.join('\n'));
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
    return { fetch: fetchStub, stored };
}

const open = (tracks: TrackData[], options: Parameters<typeof renderApp>[2] = {}) =>
    renderApp(tiles, `#l=O&nktl=${KEY}`, { fetch: backend(...tracks).fetch, tracksOpen: false, ...options });

const panel = () => page.getByRole('complementary', { name: 'Shared route' });
const button = (name: string) => panel().getByRole('button', { name, exact: true });
const description = () => page.getByRole('textbox', { name: 'Description' });

async function openShareDialog() {
    await trackCard().getByRole('button', { name: 'Share' }).click();
    await page.getByRole('menuitem', { name: 'Share route…' }).click();
    await expect.element(description()).toBeVisible();
}

describe('Share route', () => {
    test('Link with a description', async () => {
        let clipboard = '';
        const { fetch, stored } = backend();
        await renderApp(tiles, `#l=O&nktk=${saveNktk({ ...ROUTE, description: undefined })}`, {
            fetch,
            tracksOpen: false,
            writeClipboard: async (text) => {
                clipboard = await text;
            },
        });
        await openShareDialog();
        await description().fill('Steep at the start');
        await page.getByRole('dialog').getByRole('button', { name: 'Copy link' }).click();
        await expect.poll(() => clipboard).toMatch(/\/r\/[\w-]{22}$/u);
        const body = stored.get(clipboard.slice(-22)) ?? '';
        expect(parseNktk(body)[0].description).toBe('Steep at the start');
        await cleanup();
        await renderApp(tiles, `#nktl=${clipboard.slice(-22)}`, { fetch, tracksOpen: false });
        await expect.element(panel().getByText('Steep at the start')).toBeVisible();
    });

    test('Card fails', async () => {
        let clipboard = '';
        const { fetch } = backend();
        const cards: string[] = [];
        await renderApp(tiles, `#l=O&nktk=${saveNktk(ROUTE)}`, {
            fetch: async (input, init) => {
                if (String(input).startsWith(`${config.tracksStorageServer}/card/`)) {
                    cards.push(String(input));
                    return new Response(null, { status: 500 });
                }
                return fetch(input, init);
            },
            tracksOpen: false,
            writeClipboard: async (text) => {
                clipboard = await text;
            },
        });
        await openShareDialog();
        await page.getByRole('dialog').getByRole('button', { name: 'Copy link' }).click();
        await expect.element(page.getByText('Link copied')).toBeVisible();
        expect(cards).toEqual([`${config.tracksStorageServer}/card/${clipboard.slice(-22)}`]);
    });

    test('Description stays in the track', async () => {
        const autosave = memoryAutosave();
        const { fetch } = backend();
        const options = { fetch, autosave, tracksOpen: false, writeClipboard: async () => {} };
        await renderApp(tiles, `#l=O&nktk=${saveNktk({ ...ROUTE, description: undefined })}`, options);
        await openShareDialog();
        await description().fill('Take water');
        await page.getByRole('dialog').getByRole('button', { name: 'Copy link' }).click();
        await expect.element(description()).not.toBeInTheDocument();
        await openShareDialog();
        await expect.element(description()).toHaveValue('Take water');
        await userEvent.keyboard('{Escape}');
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Take water');
        await cleanup();
        await renderApp(tiles, '#m=12/42.39/45.6&l=O', { ...options, tracksOpen: true });
        await page.getByRole('list', { name: 'Tracks' }).getByRole('button', { name: ROUTE.name, exact: true }).click();
        await trackCard().getByRole('button', { name: 'More' }).click();
        await page.getByRole('menuitem', { name: 'Show description' }).click();
        await expect.element(panel().getByText('Take water')).toBeVisible();
    });
});

describe('Route panel of a link', () => {
    test('Link to one route', async () => {
        await open([ROUTE]);
        await expect.element(panel().getByRole('heading', { name: 'Omalo → Dartlo' })).toBeVisible();
        await expect.element(panel().getByText(/Steep at the start\./)).toBeVisible();
        await expect.element(panel().getByText('Highest')).toBeVisible();
        for (const label of ['Distance', 'Ascent']) {
            await expect.element(panel().getByText(label, { exact: true })).toBeVisible();
        }
        // the file has no numbers of the router
        await expect.element(panel().getByText('Time', { exact: true })).not.toBeInTheDocument();
        await expect.element(panel().getByText('2150 m')).toBeVisible();
        await expect.element(panel().getByRole('button', { name: /^Spring by the bridge/ })).toBeVisible();
        await expect.element(trackCard()).not.toBeInTheDocument();
    });

    test('Link to several tracks', async () => {
        await open([ROUTE, { ...ROUTE, name: 'Second' }]);
        await expect.element(trackCard()).toBeVisible();
        await expect.element(trackCard().getByText('Omalo → Dartlo')).toBeVisible();
        await expect.element(panel()).not.toBeInTheDocument();
    });

    test('HTML in a description', async () => {
        await open([{ ...ROUTE, description: '<b>steep</b>' }]);
        await expect.element(panel().getByText('<b>steep</b>')).toBeVisible();
        expect(panel().element().querySelector('b')).toBeNull();
    });

    test('Waypoint of the panel', async () => {
        const { map } = await open([ROUTE]);
        await panel()
            .getByRole('button', { name: /^Spring by the bridge/ })
            .click();
        await expect.poll(() => map.getZoom()).toBe(14);
        const at = map.project(SPRING);
        // in the part of the map that the panel does not cover
        expect(at.x).toBeGreaterThan(panel().element().getBoundingClientRect().right);
        expect(at.x).toBeLessThan(WINDOW[0]);
    });
});

describe('Actions of the route panel', () => {
    test('Edit a copy', async () => {
        await open([ROUTE]);
        await button('Edit a copy').click();
        await expect.element(panel()).not.toBeInTheDocument();
        await expect.element(editPanel()).toBeVisible();
    });

    test('Close and open again', async () => {
        await open([ROUTE]);
        await button('Close').click();
        await expect.element(panel()).not.toBeInTheDocument();
        await trackCard().getByRole('button', { name: 'More' }).click();
        await page.getByRole('menuitem', { name: 'Show description' }).click();
        await expect.element(panel().getByText(/Steep at the start\./)).toBeVisible();
    });
});

describe('Place of the route panel', () => {
    const inside = (map: { project(at: LatLng): { x: number; y: number } }) => LINE.map((at) => map.project(at));

    test('Route next to the panel', async () => {
        const { map } = await open([ROUTE]);
        const { right } = panel().element().getBoundingClientRect();
        expect(features<LineString>(map, TRACK_LINES)).not.toHaveLength(0);
        for (const { x, y } of inside(map)) {
            expect(x).toBeGreaterThan(right);
            expect(x).toBeLessThan(WINDOW[0]);
            expect(y).toBeGreaterThan(0);
            expect(y).toBeLessThan(WINDOW[1]);
        }
    });

    test('Scale and attribution under a tall panel', async () => {
        const [width] = WINDOW;
        await page.viewport(width, 460);
        await open([{ ...ROUTE, description: 'A long day.\n'.repeat(60) }]);
        const { left, bottom } = panel().element().getBoundingClientRect();
        for (const name of ['.maplibregl-ctrl-scale', '.maplibregl-ctrl-attrib']) {
            const box = document.querySelector(name)?.getBoundingClientRect();
            expect(box?.left).toBeLessThan(left + 20);
            expect(box?.top).toBeGreaterThan(bottom);
        }
    });

    // MapLibre sends load only after all tiles of the start view: the map must not wait for it
    test('Slow tiles of the start view: the map is at the route before they come', async () => {
        const release = tiles.hold(/./);
        const opened = open([ROUTE]);
        await expect.poll(() => location.hash, { timeout: 8000 }).toMatch(/m=[\d.]+\/42\.[34]/);
        release();
        await opened;
    });

    test('Sheet on a phone', async () => {
        await page.viewport(390, 700);
        const { map } = await open([ROUTE]);
        const top = () => panel().element().getBoundingClientRect().top;
        await expect.poll(() => Math.abs(top() / 700 - 0.46)).toBeLessThan(0.05);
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
});
