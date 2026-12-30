import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { cardOf, P, routePage, trackCard } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, press, renderApp } from '@/test/render-app';
import {
    backend,
    button,
    heading,
    LINE,
    menuItem,
    open,
    openOwn,
    openSaved,
    PLAIN,
    pageFromCard,
    pathKey,
    ROUTE,
    row,
    SPRING,
    setupRoutePage,
    WINDOW,
} from '@/test/route-page-app';
import { tiles } from '@/test/setup-app';
import { toGpx } from '@/tracks/export';
import type { LatLng } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';
import { trackKey } from '@/tracks/share';

// The page of a route in App on a real map (spec route-page): opening, content. Test names are scenarios of the
// spec. The addresses, the uploads and the links without a map are in controller.test.ts.

setupRoutePage();

const figure = (label: string) => routePage().getByText(label, { exact: true });

const gpxFile = (name: string, line: LatLng[]) => new File([toGpx(name, [line], [])], `${name}.gpx`);

async function openFiles(...files: File[]) {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    await userEvent.upload(input as HTMLInputElement, files);
}

describe('Page opens', () => {
    test('Click on an own route', async () => {
        const { requests, fetch } = backend();
        await openOwn(PLAIN, { fetch });
        expect(routePage().query()).toBeNull();
        expect(location.pathname).toBe('/');
        await press(trackCard().getByRole('button', { name: 'More' }));
        await expect.element(menuItem('Rename')).toBeVisible();
        // the big page is for a route that came by a link
        expect(menuItem('Route page').query()).toBeNull();
        expect(requests.filter((url) => url.includes('/track/'))).toEqual([]);
    });

    test('Page of a saved route', async () => {
        await openSaved(ROUTE);
        await pageFromCard();
        await expect.element(heading(ROUTE.name)).toBeVisible();
        await expect.element(routePage().getByText(/Take water\./)).toBeVisible();
        await expect.element(button('GPX')).toBeVisible();
        // the route is in the list already
        expect(button('Add to tracks').query()).toBeNull();
        expect(trackCard().query()).toBeNull();
        expect(pathKey()).toBe(trackKey(saveNktk(ROUTE)));
    });

    test('Saved route without a description and photos', async () => {
        await openSaved(PLAIN);
        await press(trackCard().getByRole('button', { name: 'More' }));
        await expect.element(menuItem('Rename')).toBeVisible();
        expect(menuItem('Route page').query()).toBeNull();
    });

    test('Own link', async () => {
        const autosave = memoryAutosave();
        const { fetch, key } = backend(ROUTE);
        await openSaved(ROUTE, { fetch, autosave });
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Dartlo');
        await cleanup();
        await renderApp(tiles, '#l=O', { fetch, autosave, path: `/r/${key}`, tracksOpen: false });
        await expect.element(cardOf(ROUTE.name)).toBeVisible();
        expect(routePage().query()).toBeNull();
        await expect.poll(() => location.pathname).toBe('/');
        await openTracks();
        expect(row(ROUTE.name).elements()).toHaveLength(1);
    });

    test('One file', async () => {
        const { map } = await renderApp(tiles, '#l=O', { fetch: backend().fetch, tracksOpen: false });
        await openFiles(gpxFile('hike', LINE));
        await expect.element(cardOf('hike')).toBeVisible();
        await expect.poll(() => map.getCenter().lat).toBeCloseTo(42.39, 0);
        expect(routePage().query()).toBeNull();
        expect(location.pathname).not.toMatch(/^\/r\//u);
    });

    test('Several files', async () => {
        await renderApp(tiles, '#l=O', { fetch: backend().fetch });
        await openFiles(gpxFile('one', LINE), gpxFile('two', LINE.slice(1)));
        await expect.element(row('two')).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
        expect(location.pathname).not.toMatch(/^\/r\//u);
    });

    test('Restored tracks', async () => {
        const autosave = memoryAutosave();
        await openOwn(PLAIN, { autosave });
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Dartlo');
        await cleanup();
        await renderApp(tiles, '#m=12/42.39/45.6&l=O', { autosave, fetch: backend().fetch });
        await expect.element(row(ROUTE.name)).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
    });
});

describe('Content of the page', () => {
    test('Numbers of the page', async () => {
        // 0.009° of latitude is 1.00 km, and the elevation there is 45 m higher
        await open([{ name: 'Climb', segments: [[P(42.36, 45.6), P(42.369, 45.6)]], points: [] }]);
        await expect.element(figure('Length')).toBeVisible();
        const figures = page.getByTestId('route-figures');
        await expect.element(figures.getByText('1.00 km')).toBeVisible();
        await expect.element(figures.getByText('45 m')).toBeVisible();
        await expect.element(figures.getByText('1845 m')).toBeVisible();
    });

    test('Numbers of a routed track', async () => {
        const stats = { ascent: 600, descent: 431, time: 12_104 };
        await open([
            {
                ...PLAIN,
                routes: [{ waypoints: [0, LINE.length - 1], legs: [{ state: 'routed', activity: 'hiking', stats }] }],
            },
        ]);
        await expect.element(routePage().getByText('~3 h 20 min · Hiking')).toBeVisible();
    });

    test('No elevation data', async () => {
        const { fetch, down } = backend(PLAIN);
        down.elevations = true;
        await open([PLAIN], { fetch });
        await expect.element(button('Retry')).toBeVisible();
        await expect.element(figure('Length')).toBeVisible();
        await expect.element(figure('Ascent')).not.toBeInTheDocument();
        down.elevations = false;
        await button('Retry').click();
        await expect.element(figure('Ascent')).toBeVisible();
    });

    test('Point of the route', async () => {
        const { map } = await open([ROUTE]);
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
