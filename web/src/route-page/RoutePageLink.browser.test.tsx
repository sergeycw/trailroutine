import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { cardOf, features, routePage, trackCard } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import {
    backend,
    button,
    heading,
    open,
    openOwn,
    PLAIN,
    pathKey,
    ROUTE,
    row,
    SHOWN,
    setupRoutePage,
} from '@/test/route-page-app';
import { tiles } from '@/test/setup-app';
import { saveNktk } from '@/tracks/nktk';
import { trackKey } from '@/tracks/share';
import { TRACK_LINES } from '@/tracks/style';

// The page of a route in App on a real map (spec route-page): a received route, its description and its link. Test
// names are scenarios of the spec.

setupRoutePage();

describe('Received routes', () => {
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
        await expect.element(button('Add to tracks')).toBeVisible();
        await expect.element(button('GPX')).toBeVisible();
        expect(page.getByTestId('save-route').query()).toBeNull();
        await expect.element(routePage().getByText(/Steep at the start\./)).toBeVisible();
        // a link and the text of the author are not for a change here
        for (const name of ['Share', 'Copy link', 'More', 'Edit', 'Add a description']) {
            expect(button(name).query()).toBeNull();
        }
        expect(routePage().getByRole('textbox').query()).toBeNull();
    });

    test('Add a received route', async () => {
        const autosave = memoryAutosave();
        await open([ROUTE], { autosave });
        await expect.element(heading(ROUTE.name)).toBeVisible();
        expect(JSON.stringify(await autosave.load()) ?? '').not.toContain('Dartlo');
        await button('Add to tracks').click();
        await expect.element(cardOf(ROUTE.name)).toBeVisible();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.poll(() => location.hash).toMatch(/m=/);
        expect(location.pathname).toBe('/');
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Dartlo');
        await openTracks();
        await expect.element(row(ROUTE.name)).toBeVisible();
    });

    test('Close without an add', async () => {
        const autosave = memoryAutosave();
        const { map } = await open([ROUTE], { autosave });
        await expect.element(heading(ROUTE.name)).toBeVisible();
        await button('Back to the map').click();
        await expect.element(routePage()).not.toBeInTheDocument();
        expect(trackCard().query()).toBeNull();
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(0);
        await expect.element(page.getByRole('button', { name: 'Tracks', exact: true })).toBeVisible();
        await expect.element(page.getByText('Route not added')).toBeVisible();
        expect(JSON.stringify(await autosave.load()) ?? '').not.toContain('Dartlo');
        await page.getByRole('button', { name: 'Add', exact: true }).click();
        await expect.element(cardOf(ROUTE.name)).toBeVisible();
        expect(routePage().query()).toBeNull();
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Dartlo');
    });
});

describe('Description', () => {
    test('HTML in a description', async () => {
        await open([{ ...ROUTE, description: '<b>steep</b>' }]);
        await expect.element(routePage().getByText('<b>steep</b>')).toBeVisible();
        expect(routePage().element().querySelector('b')).toBeNull();
    });
});

describe('Link of the page', () => {
    test('Reload before an add', async () => {
        const autosave = memoryAutosave();
        const mine = { ...PLAIN, name: 'Mine' };
        await openOwn(mine, { autosave });
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Mine');
        await cleanup();
        for (let visit = 0; visit < 2; visit += 1) {
            await open([ROUTE], { autosave });
            await expect.element(heading(ROUTE.name)).toBeVisible();
            await cleanup();
        }
        const saved = JSON.stringify(await autosave.load());
        expect(saved).toContain('Mine');
        expect(saved).not.toContain('Dartlo');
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
