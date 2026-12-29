import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { backToMap, click, features, P, pressEscape, routePage, waypoints } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { A, tickLabels, VIEW } from '@/test/ticks';
import { distance } from './geometry';
import { TRACK_LINES } from './style';

// The ruler in App (spec tracks, «Линейка»). Test names are scenarios of the spec.

setupApp();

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
