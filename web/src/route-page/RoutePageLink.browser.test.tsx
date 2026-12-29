import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { editPanel, finishEdit, routePage } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import {
    backend,
    button,
    description,
    heading,
    menuItem,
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
import { parseNktk, saveNktk } from '@/tracks/nktk';
import { trackKey } from '@/tracks/share';

// The page of a route in App on a real map (spec route-page): own and received routes, the description, the link. Test
// names are scenarios of the spec.

setupRoutePage();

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
