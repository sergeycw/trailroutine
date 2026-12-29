import type { Point } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { backToMap, click, features, finishEdit, P, pressEscape, routePage, waypoints } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { AUTO_ACTIONS, AUTO_NAME, openTracks, renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { distance } from './geometry';
import { parseNktkSequence } from './nktk';
import { TRACK_LINES, TRACK_TICKS } from './style';

// Distance ticks and the ruler in App (spec tracks, «Отметки расстояния», «Линейка»). Routing is off: lines are
// straight, and lengths come from the waypoints.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

const VIEW = '#m=14/41.69/44.785&l=O';
const A = P(41.685, 44.765);
// 2.3 km to the east of A along the parallel
const B = P(41.685, 44.765 + 2300 / distance(A, P(41.685, 45.765)));

const tickLabels = (map: MaplibreMap) =>
    features<Point>(map, TRACK_TICKS).map((feature) => feature.properties?.label as string);

async function trackMenu(name: string | RegExp, item: string) {
    await page.getByRole('button', { name: typeof name === 'string' ? `Actions for ${name}` : name }).click();
    await page.getByRole('menuitemcheckbox', { name: item }).click();
}

async function drawTrack(map: MaplibreMap, points: { lat: number; lng: number }[]) {
    await page.getByRole('button', { name: 'New track' }).first().click();
    for (const point of points) {
        await click(map, point);
    }
    pressEscape();
    await finishEdit();
    await backToMap();
    await openTracks();
}

describe('Отметки расстояния', () => {
    test('Отметки на отрезке', async () => {
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }) });
        await drawTrack(map, [A, B]);
        expect(tickLabels(map)).toEqual([]);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        // z14 MapLibre at latitude 41.7: 15 mm ≈ 170 m, so the step is 0.5 km
        await expect.poll(() => tickLabels(map)).toEqual(['0.5 km', '1 km', '1.5 km', '2 km', '0 km', '2.3 km']);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        await expect.poll(() => tickLabels(map)).toEqual([]);
    });

    test('Зум меняет шаг', async () => {
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }) });
        await drawTrack(map, [A, B]);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        await expect.poll(() => tickLabels(map)).toHaveLength(6);
        // z11: 15 mm ≈ 1.6 km, so the step is 2 km, and the 2 km tick is nearer than 0.8 km to the end and goes away
        map.jumpTo({ zoom: 11 });
        await expect.poll(() => tickLabels(map)).toEqual(['0 km', '2.3 km']);
    });

    test('Отметки в ссылке', async () => {
        const stored: string[] = [];
        const fetchFn: typeof fetch = async (input, init) => {
            // the page also asks for elevations and photos, and uploads the card
            if (String(input).startsWith(`${config.tracksStorageServer}/track/`)) {
                stored.push(String(init?.body));
            }
            return new Response('', { status: 200 });
        };
        const { map } = await renderApp(tiles, VIEW, {
            router: fakeRouter({ auto: true }),
            fetch: fetchFn,
            writeClipboard: async (text) => {
                await text;
            },
        });
        await drawTrack(map, [A, B]);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        await page.getByRole('button', { name: AUTO_NAME, exact: true }).click();
        await routePage().getByRole('button', { name: 'Copy link' }).click();
        await expect
            .poll(() => stored.map((body) => parseNktkSequence(body)[0].measureTicksShown), { timeout: 4000 })
            .toContain(true);
    });

    test('отметки видны во время правки отрезка', async () => {
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }) });
        await page.getByRole('button', { name: 'Measure distance' }).click();
        await click(map, A);
        await click(map, B);
        // drawing still goes on
        await expect.poll(() => tickLabels(map)).toContain('2.3 km');
    });
});

describe('Линейка', () => {
    const panel = () => page.getByTestId('ruler-panel');
    const rows = () => page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');
    const lines = (map: MaplibreMap) => features(map, TRACK_LINES);
    // 1.2 km to the east of A
    const END = P(41.685, 44.765 + 1200 / distance(A, P(41.685, 45.765)));

    async function measure(options: Parameters<typeof renderApp>[2] = {}) {
        const router = fakeRouter({ auto: true });
        const { map } = await renderApp(tiles, VIEW, { router, ...options });
        await page.getByRole('button', { name: 'Measure distance' }).click();
        await click(map, A);
        await click(map, END);
        return { map, router };
    }

    test('Измерить расстояние', async () => {
        const { map } = await measure();
        await expect.element(panel().getByTestId('ruler-length')).toHaveTextContent('1.20 km');
        await expect.poll(() => tickLabels(map)).toEqual(['0.5 km', '1 km', '0 km', '1.2 km']);
        expect(rows().elements()).toHaveLength(0);
    });

    test('End of the measurement', async () => {
        const { map } = await measure();
        pressEscape();
        await expect.element(panel()).not.toBeInTheDocument();
        await expect.poll(() => [...lines(map), ...waypoints(map), ...tickLabels(map)]).toHaveLength(0);
        await expect.element(page.getByTestId('search-bar')).toBeVisible();
        await expect.element(page.getByRole('button', { name: 'Tracks', exact: true })).toBeVisible();
        expect(routePage().elements()).toHaveLength(0);

        await page.getByRole('button', { name: 'Measure distance' }).click();
        await click(map, A);
        await click(map, END);
        await panel().getByRole('button', { name: 'Close ruler' }).click();
        await expect.element(panel()).not.toBeInTheDocument();
        await expect.poll(() => lines(map)).toHaveLength(0);
        await expect.element(page.getByRole('button', { name: 'Tracks', exact: true })).toBeVisible();
    });

    test('Keep as track', async () => {
        const { map } = await measure();
        await panel().getByRole('button', { name: 'Save as track' }).click();
        await expect.element(panel()).not.toBeInTheDocument();
        await expect.element(routePage()).toBeVisible();
        await backToMap();
        await openTracks();
        await expect.element(page.getByRole('button', { name: 'Tracks 1' })).toBeVisible();
        await expect.element(rows().getByTestId('track-length')).toHaveTextContent('1.20 km');
        await expect.poll(() => tickLabels(map)).toEqual(['0.5 km', '1 km', '0 km', '1.2 km']);
    });

    test('Click past the measurement', async () => {
        const { map } = await measure();
        // a click on the last point ends the drawing
        await click(map, END);
        await expect.element(panel()).not.toHaveAttribute('data-drawing');
        await click(map, P(41.692, 44.78));
        await expect.element(panel().getByTestId('ruler-length')).toHaveTextContent('1.20 km');
        // the editor draws the line in edit: its two waypoints are in place
        expect(waypoints(map)).toHaveLength(2);
    });

    test('Ruler with routing on', async () => {
        localStorage.setItem('nakarte-web:routing-activity', 'hiking');
        const { router } = await measure();
        await expect.element(panel().getByTestId('ruler-length')).toHaveTextContent('1.20 km');
        expect(router.calls).toEqual([]);
    });

    test('Reload during a measurement', async () => {
        const storage = memoryAutosave();
        await measure({ autosave: storage });
        await cleanup();
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }), autosave: storage });
        await expect.element(page.getByRole('button', { name: 'Tracks', exact: true })).toBeVisible();
        expect(lines(map)).toHaveLength(0);
    });

    test('Ruler without the profile button', async () => {
        await measure();
        await expect.element(panel().getByTestId('ruler-length')).toHaveTextContent('1.20 km');
        expect(page.getByRole('button', { name: 'Elevation profile' }).elements()).toHaveLength(0);
    });
});
