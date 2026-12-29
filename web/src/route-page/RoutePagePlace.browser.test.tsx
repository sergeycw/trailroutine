import type { LineString } from 'geojson';
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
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

describe('Name of the route on the page', () => {
    const LONG =
        '2025-10-10_2625872891_National Park Sabaduri - from the lower gate to the Sabaduri pass and back - komoot.gpx';
    const lines = (name: string) => {
        const element = heading(name).element();
        return Math.round(
            element.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(element).lineHeight),
        );
    };

    test('Long name of a route', async () => {
        for (const [width, height] of [WINDOW, [390, 844]]) {
            await page.viewport(width, height);
            await open([{ ...ROUTE, name: LONG }]);
            await expect.element(button(LONG)).toHaveAttribute('aria-expanded', 'false');
            expect(lines(LONG)).toBe(2);
            await button(LONG).click();
            await expect.element(button(LONG)).toHaveAttribute('aria-expanded', 'true');
            expect(lines(LONG)).toBeGreaterThan(2);
            // the button has the focus after the click
            await userEvent.keyboard('{Enter}');
            await expect.element(button(LONG)).toHaveAttribute('aria-expanded', 'false');
            expect(lines(LONG)).toBe(2);
            await cleanup();
        }
    });

    test('Short name of a route', async () => {
        await open([ROUTE]);
        await expect.element(heading(ROUTE.name)).toBeVisible();
        expect(lines(ROUTE.name)).toBe(1);
        expect(button(ROUTE.name).query()).toBeNull();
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

    test('Low window', async () => {
        await page.viewport(WINDOW[0], 400);
        await open([ROUTE]);
        await expect.element(page.getByTestId('route-figures').getByText('Highest')).toBeVisible();
        const box = () => routePage().element().getBoundingClientRect();
        await expect.poll(() => [box().left, box().top, 400 - box().bottom]).toEqual([12, 12, 12]);
        const back = button('Back to the map').element();
        const { top } = back.getBoundingClientRect();
        const name = heading(ROUTE.name).element();
        const before = name.getBoundingClientRect().top;
        routePage()
            .getByRole('button', { name: /^Spring by the bridge/ })
            .element()
            .scrollIntoView();
        await expect.poll(() => name.getBoundingClientRect().top).toBeLessThan(before);
        expect(back.getBoundingClientRect().top).toBe(top);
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
        const { map } = await open([{ ...ROUTE, description: 'Take water.\n'.repeat(30) }]);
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

    test('Short page on a phone', async () => {
        await page.viewport(390, 1200);
        await open([{ ...PLAIN, points: [] }]);
        const box = () => routePage().element().getBoundingClientRect();
        const last = page.getByTestId('profile-graph');
        await expect.element(last).toBeVisible();
        await expect.poll(() => box().bottom).toBe(1188);
        await expect.poll(() => box().bottom - last.element().getBoundingClientRect().bottom).toBeLessThan(60);
        // lower than the middle position, 62 % of the window
        expect(box().height).toBeLessThan(1200 * 0.62 - 40);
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
