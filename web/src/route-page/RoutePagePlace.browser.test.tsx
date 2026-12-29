import type { LineString } from 'geojson';
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { features, idle, pressEscape, routePage } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import {
    backend,
    button,
    heading,
    LINE,
    menuItem,
    open,
    openOwn,
    PLAIN,
    ROUTE,
    row,
    setupRoutePage,
    WINDOW,
} from '@/test/route-page-app';
import { tiles } from '@/test/setup-app';
import type { LatLng } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';
import { TRACK_LINES } from '@/tracks/style';

// The place of the page on the screen and the way back to the map (spec route-page). Test names are scenarios of the
// spec.

setupRoutePage();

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
