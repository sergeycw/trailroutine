import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { click, editPanel, finishEdit, newTrack, P, routePage } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { renderApp } from '@/test/render-app';
import {
    backend,
    button,
    heading,
    LINE,
    openOwn,
    PLAIN,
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
// spec. The addresses, the uploads and the photo choice without a map are in controller.test.ts.

setupRoutePage();

const figure = (label: string) => routePage().getByText(label, { exact: true });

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
