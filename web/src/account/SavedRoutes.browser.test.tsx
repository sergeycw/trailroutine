import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import { parseNktk } from '@/tracks/nktk';
import '@/index.css';
import {
    app,
    bookmark,
    button,
    EMAIL,
    enterCode,
    mapRows,
    noNetwork,
    openCardOf,
    openMapTracks,
    openSaved,
    ROUTES,
    savedPanel,
    sendCode,
    setupAccount,
    signedInService,
    withTrack,
} from '@/test/account-app';
import { FAKE_CODE, fakeAccount } from '@/test/fake-account';
import { cardOf, routePage, trackCard } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';

// The saved routes in App (spec account-interface). Test names are scenarios of the spec.

setupAccount();

const inCard = (name: string) => trackCard().getByRole('button', { name, exact: true });

const savedRow = (name: string) => savedPanel().getByRole('button', { name, exact: true });

async function routeMenu(route: string, item: string) {
    await button(`Actions for ${route}`).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
}

async function renameOnMap(from: string, to: string) {
    await button(`Actions for ${from}`).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill(to);
    await userEvent.keyboard('{Enter}');
    await expect.element(button(`Actions for ${to}`)).toBeVisible();
}

describe('Save of a track', () => {
    test('Saved track after a reload', async () => {
        const service = signedInService();
        const autosave = memoryAutosave();
        await app(service, { ...withTrack, signedIn: true, autosave });
        await bookmark().click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await cleanup();
        await app(service, { signedIn: true, autosave });
        await mapRows().getByRole('button', { name: 'Walk', exact: true }).click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        expect(page.getByTestId('unsaved-changes').query()).toBeNull();
        expect(service.routes).toHaveLength(3);
    });

    test('Save the changes', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        await savedRow('Gergeti').click();
        await expect.element(cardOf('Gergeti')).toBeVisible();
        await openMapTracks();
        await renameOnMap('Gergeti', 'Sameba');
        await openCardOf('Sameba');
        await expect.element(page.getByTestId('unsaved-changes')).toBeVisible();
        await inCard('Save').click();
        await expect.element(page.getByTestId('unsaved-changes')).not.toBeInTheDocument();
        expect(service.routes.map(({ name }) => name)).toEqual(['Sameba', 'Juta']);
    });

    test('Save as new', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        await savedRow('Gergeti').click();
        await expect.element(cardOf('Gergeti')).toBeVisible();
        await openMapTracks();
        await renameOnMap('Gergeti', 'Sameba');
        await openCardOf('Sameba');
        await inCard('Save as new').click();
        await expect.poll(() => service.routes.map(({ name }) => name)).toEqual(['Sameba', 'Gergeti', 'Juta']);
        await expect.element(page.getByTestId('unsaved-changes')).not.toBeInTheDocument();
    });

    test('No connection', async () => {
        const service = signedInService();
        service.failures.set('POST /routes', 'offline');
        await app(service, { ...withTrack, signedIn: true });
        await bookmark().click();
        await expect.element(trackCard().getByText('Not saved, no connection')).toBeVisible();
        service.failures.clear();
        await inCard('Try again').click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        expect(trackCard().getByRole('alert').filter({ hasText: 'connection' }).query()).toBeNull();
    });

    test('Account is full', async () => {
        const service = signedInService();
        service.failures.set('POST /routes', { status: 409, code: 'TOO_MANY_ROUTES' });
        await app(service, { ...withTrack, signedIn: true });
        await bookmark().click();
        await expect.element(trackCard().getByText('Not saved, the account has 500 routes')).toBeVisible();
    });
});

describe('Saved routes', () => {
    test('Row before a sign-in', async () => {
        const service = fakeAccount({ routes: ROUTES });
        await app(service);
        await page.getByTestId('account-row').getByRole('button', { name: 'Sign in' }).click();
        await sendCode();
        await enterCode(FAKE_CODE);
        await expect.element(page.getByTestId('account-row').getByText('2 routes, on any device')).toBeVisible();
        expect(service.routes).toHaveLength(2);
    });

    test('Open a route', async () => {
        await app(signedInService(), { signedIn: true });
        await openSaved();
        await savedRow('Juta').click();
        await expect.element(cardOf('Juta')).toBeVisible();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await openSaved();
        await savedRow('Juta').click();
        await expect.element(cardOf('Juta')).toBeVisible();
        await openMapTracks();
        await expect.poll(() => mapRows().elements()).toHaveLength(1);
    });

    test('Empty list', async () => {
        await app(fakeAccount({ email: EMAIL }), { signedIn: true });
        await openSaved();
        await expect.element(savedPanel().getByText('Saved routes appear here')).toBeVisible();
    });

    test('List does not load', async () => {
        const service = signedInService();
        service.failures.set('GET /routes', 'offline');
        await app(service, { signedIn: true });
        await openSaved();
        await expect.element(savedPanel().getByRole('alert')).toHaveTextContent('No connectionTry again');
        service.failures.clear();
        await savedPanel().getByRole('button', { name: 'Try again' }).click();
        await expect.element(savedRow('Juta')).toBeVisible();
    });

    test('Rename', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        await savedRow('Juta').click();
        await expect.element(cardOf('Juta')).toBeVisible();
        await openSaved();
        await routeMenu('Juta', 'Rename');
        await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill('Juta pass');
        await userEvent.keyboard('{Enter}');
        await expect.element(savedRow('Juta pass')).toBeVisible();
        await openCardOf('Juta pass');
        expect(page.getByTestId('unsaved-changes').query()).toBeNull();
        expect(service.routes[1].name).toBe('Juta pass');
    });

    test('Share a saved route', async () => {
        const service = signedInService();
        const copied: string[] = [];
        const photoSearches: string[] = [];
        const sent: string[] = [];
        const fetchFn = service.fetch(config.accountUrl, async (input, init) => {
            const url = String(input);
            if (url.startsWith(config.tracksStorageServer) && init?.method === 'POST') {
                if (url.includes('/track/')) {
                    sent.push(String(init.body));
                }
                return new Response('');
            }
            if (url.startsWith('https://commons.wikimedia.org/')) {
                photoSearches.push(url);
                return new Response(null, { status: 503 });
            }
            return noNetwork(input, init);
        });
        await app(service, {
            signedIn: true,
            fetch: fetchFn,
            writeClipboard: async (text) => {
                copied.push(await text);
            },
        });
        await openSaved();
        await routeMenu('Juta', 'Share…');
        const dialog = page.getByRole('dialog', { name: 'Share route' });
        await dialog.getByRole('textbox', { name: 'Description' }).fill('Two days');
        await dialog.getByRole('button', { name: 'Copy link' }).click();
        await expect.poll(() => copied, { timeout: 8000 }).toHaveLength(1);
        expect(photoSearches).toHaveLength(1);
        expect(parseNktk(sent.at(-1) ?? '')[0]).toMatchObject({ name: 'Juta', description: 'Two days' });
        // the route does not come to the map
        expect(trackCard().query()).toBeNull();
        expect(copied[0]).toMatch(/\/r\/[\w-]{22}$/u);
        expect(routePage().query()).toBeNull();
        await expect.element(savedRow('Juta')).toBeInTheDocument();
    });

    test('A saved route does not load for sharing', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        service.failures.set(`GET /routes/${service.routes[1].id}`, 'offline');
        await routeMenu('Juta', 'Share…');
        await expect.element(page.getByText('Route not loaded', { exact: false })).toBeVisible();
        expect(page.getByText('Link copied').query()).toBeNull();
    });

    test('Undo a deletion', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        await savedRow('Juta').click();
        await expect.element(trackCard()).toBeVisible();
        await openSaved();
        await routeMenu('Juta', 'Delete from account');
        await expect.element(page.getByText('Deleted from account')).toBeVisible();
        await expect.element(savedRow('Juta')).not.toBeInTheDocument();
        await openCardOf('Juta');
        await expect.element(bookmark()).not.toHaveAttribute('data-saved');
        await button('Undo').click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await openSaved();
        await expect.element(savedRow('Juta')).toBeVisible();
        expect(service.requests.filter((request) => request.startsWith('DELETE'))).toEqual([]);
    });
});
