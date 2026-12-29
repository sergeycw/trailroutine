import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import { FAKE_CODE, type FakeAccount, fakeAccount } from '@/test/fake-account';
import { backToMap, newTrack, P, pageOf, routePage } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import type { LatLng } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';

// The sign-in and the saved routes in App (spec account-interface). Test names are scenarios of the spec

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'requests past localhost and the tiles').toEqual([]);
});

const VIEW = '#m=14/41.695/44.785&l=O';
const EMAIL = 'hiker@example.com';
const WEST = [P(41.69, 44.775), P(41.699, 44.775)];
const EAST = [P(41.69, 44.795), P(41.699, 44.795)];
const line = (name: string, segment: LatLng[]) => saveNktk({ name, segments: [segment], points: [] });
const ROUTES = [
    { name: 'Gergeti', nktk: line('Gergeti', WEST) },
    { name: 'Juta', nktk: line('Juta', EAST) },
];

// the storage of the links takes each route: its errors on the page have their own tests (RoutePage.browser.test.tsx)
const noNetwork: typeof fetch = async (input) => {
    if (String(input).startsWith(config.tracksStorageServer)) {
        return new Response('');
    }
    throw new TypeError(`no network in tests: ${String(input)}`);
};

// signedIn: the browser remembers a sign-in, as after a sign-in on the last visit
function app(
    service: FakeAccount,
    options: Parameters<typeof renderApp>[2] & { signedIn?: boolean; hash?: string } = {},
) {
    const { signedIn = false, hash = '', ...rest } = options;
    if (signedIn) {
        localStorage.setItem('nakarte-web:account', '1');
    }
    return renderApp(tiles, `${VIEW}${hash}`, {
        fetch: service.fetch(config.accountUrl, noNetwork),
        writeClipboard: async (text) => {
            await text;
        },
        ...rest,
    });
}
const withTrack = { hash: `&nktk=${line('Walk', WEST)}`, routePage: true, tracksOpen: false };
const signedInService = () => fakeAccount({ email: EMAIL, routes: ROUTES });

const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
const inCard = (name: string) => routePage().getByRole('button', { name, exact: true });
const bookmark = () => page.getByTestId('save-bookmark');
const signInWindow = () => page.getByTestId('sign-in');
const savedPanel = () => page.getByTestId('saved-routes');
const savedRow = (name: string) => savedPanel().getByRole('button', { name, exact: true });
const mapRows = () => page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');

async function sendCode() {
    await signInWindow().getByRole('textbox', { name: 'Email' }).fill(EMAIL);
    await button('Send code').click();
    await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeVisible();
}
const enterCode = (code: string) => page.getByRole('textbox', { name: 'Code' }).fill(code);

// from the saved routes back to the tracks of the map
async function openMapTracks() {
    if (routePage().query()) {
        await backToMap();
    }
    if (savedPanel().query()) {
        await button('Back').click();
    }
    await openTracks();
}
async function openPageOf(name: string) {
    await openMapTracks();
    await mapRows().getByRole('button', { name, exact: true }).click();
    await expect.element(pageOf(name)).toBeVisible();
}
async function openSaved() {
    await openMapTracks();
    await page.getByTestId('account-row').getByRole('button').click();
    await expect.element(savedPanel()).toBeVisible();
}
async function routeMenu(route: string, item: string) {
    await button(`Actions for ${route}`).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
}

describe('Sign-in is optional', () => {
    test('Work without a sign-in', async () => {
        const service = fakeAccount();
        const autosave = memoryAutosave();
        const { map } = await app(service, { autosave });
        await newTrack(map, WEST);
        await button('Done, finish editing').click();
        await expect.element(bookmark()).not.toHaveAttribute('data-saved');
        await cleanup();
        await app(service, { autosave });
        await expect.element(mapRows()).toBeVisible();
        expect(signInWindow().query()).toBeNull();
        expect(service.requests).toEqual([]);
    });

    test('Account service does not respond', async () => {
        const service = fakeAccount();
        service.failures.set('GET /auth/get-session', 'offline');
        await app(service, { ...withTrack, signedIn: true });
        await expect.element(routePage()).toBeVisible();
        await expect.poll(() => service.requests).toEqual(['GET /auth/get-session']);
        // the profile of the page has its own alert: the test network has no elevation API
        expect(page.getByRole('alert').filter({ hasText: 'connection' }).query()).toBeNull();
        expect(signInWindow().query()).toBeNull();
    });
});

describe('Sign-in window', () => {
    test('Save before a sign-in', async () => {
        const service = fakeAccount();
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await expect.element(signInWindow().getByText(`Sent to ${EMAIL}`)).toBeVisible();
        // the sixth digit sends the code
        await enterCode(FAKE_CODE);
        await expect.element(page.getByText('Saved in your account', { exact: true }).first()).toBeVisible();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        expect(signInWindow().query()).toBeNull();
        expect(service.routes.map(({ name }) => name)).toEqual(['Walk']);
        expect(JSON.stringify(localStorage)).not.toContain(EMAIL);
    });

    test('Wrong code', async () => {
        const service = fakeAccount();
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await enterCode('000000');
        await expect.element(page.getByText('Wrong code. 2 attempts left')).toBeVisible();
        await expect.element(page.getByRole('textbox', { name: 'Code' })).toHaveValue('');
        await enterCode('000001');
        await expect.element(page.getByText('Wrong code. 1 attempt left')).toBeVisible();
        await enterCode('000002');
        await expect.element(page.getByText('Wrong code. Send a new code')).toBeVisible();
        await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeDisabled();
    });

    test('Emails are not available', async () => {
        const service = fakeAccount();
        service.failures.set('POST /auth/email-otp/send-verification-otp', { status: 503, code: 'EMAIL_UNAVAILABLE' });
        await app(service, withTrack);
        await bookmark().click();
        await signInWindow().getByRole('textbox', { name: 'Email' }).fill(EMAIL);
        await button('Send code').click();
        await expect.element(page.getByText('Email codes are not available today. Use Google')).toBeVisible();
        await expect.element(button('Send code')).toBeDisabled();
        await expect.element(button('Continue with Google')).toBeEnabled();
        // the disabled button lost the focus: Escape closes the window only, not the page under it
        await userEvent.keyboard('{Escape}');
        await expect.element(signInWindow()).not.toBeInTheDocument();
        await expect.element(bookmark()).toBeVisible();
    });

    test('No network', async () => {
        const service = fakeAccount();
        service.failures.set('POST /auth/email-otp/send-verification-otp', 'offline');
        await app(service, withTrack);
        await bookmark().click();
        await signInWindow().getByRole('textbox', { name: 'Email' }).fill(EMAIL);
        await button('Send code').click();
        await expect.element(page.getByText('No connection. Your track is still in this browser')).toBeVisible();
        service.failures.clear();
        await button('Try again').click();
        await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeVisible();
    });

    test('Another code', async () => {
        const service = fakeAccount();
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await expect.element(page.getByRole('button', { name: /^Send again in 0:5\d$/ })).toBeDisabled();
        const now = Date.now();
        const clock = vi.spyOn(Date, 'now').mockImplementation(() => now + 61_000);
        await button('Send again').click();
        clock.mockRestore();
        await expect
            .poll(() => service.requests.filter((request) => request.endsWith('send-verification-otp')))
            .toHaveLength(2);
    });

    test('Google', async () => {
        const service = fakeAccount();
        const openPage = vi.fn();
        await app(service, { ...withTrack, openPage });
        await bookmark().click();
        await button('Continue with Google').click();
        await expect.poll(() => openPage.mock.calls).toHaveLength(1);
        expect(openPage.mock.calls[0][0]).toMatch(/^https:\/\/accounts\.google\.com\//);
    });

    test('Google does not work', async () => {
        // the open window hides the map from the roles: the list does not open
        await app(fakeAccount(), {
            tracksOpen: false,
            signInReturn: { error: 'access_denied', purpose: { kind: 'list' } },
        });
        await expect
            .element(page.getByText('Google sign-in did not work. Try again or use an email code'))
            .toBeVisible();
    });

    test('Privacy page from the sign-in window', async () => {
        await app(fakeAccount(), withTrack);
        await bookmark().click();
        const link = signInWindow().getByRole('link', { name: 'Privacy' });
        await expect.element(link).toHaveAttribute('href', '/privacy');
        await expect.element(link).toHaveAttribute('target', '_blank');
    });

    test('Sign-in to a closed account', async () => {
        const service = fakeAccount();
        service.closed.add(EMAIL);
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await enterCode(FAKE_CODE);
        await expect.element(page.getByRole('heading', { name: 'This account is closed' })).toBeVisible();
        await button('Write to support').click();
        await expect.element(page.getByRole('dialog').getByRole('textbox', { name: /email/i })).toBeVisible();
        expect(page.getByRole('heading', { name: 'This account is closed' }).query()).toBeNull();
    });
});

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
        await expect.element(pageOf('Gergeti')).toBeVisible();
        await openMapTracks();
        await renameOnMap('Gergeti', 'Sameba');
        await openPageOf('Sameba');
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
        await expect.element(pageOf('Gergeti')).toBeVisible();
        await openMapTracks();
        await renameOnMap('Gergeti', 'Sameba');
        await openPageOf('Sameba');
        await inCard('Save as new').click();
        await expect.poll(() => service.routes.map(({ name }) => name)).toEqual(['Sameba', 'Gergeti', 'Juta']);
        await expect.element(page.getByTestId('unsaved-changes')).not.toBeInTheDocument();
    });

    test('No connection', async () => {
        const service = signedInService();
        service.failures.set('POST /routes', 'offline');
        await app(service, { ...withTrack, signedIn: true });
        await bookmark().click();
        await expect.element(routePage().getByText('Not saved, no connection')).toBeVisible();
        service.failures.clear();
        await inCard('Try again').click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        expect(routePage().getByRole('alert').filter({ hasText: 'connection' }).query()).toBeNull();
    });

    test('Account is full', async () => {
        const service = signedInService();
        service.failures.set('POST /routes', { status: 409, code: 'TOO_MANY_ROUTES' });
        await app(service, { ...withTrack, signedIn: true });
        await bookmark().click();
        await expect.element(routePage().getByText('Not saved, the account has 500 routes')).toBeVisible();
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
        await expect.element(pageOf('Juta')).toBeVisible();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await openSaved();
        await savedRow('Juta').click();
        await expect.element(pageOf('Juta')).toBeVisible();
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
        await expect.element(pageOf('Juta')).toBeVisible();
        await openSaved();
        await routeMenu('Juta', 'Rename');
        await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill('Juta pass');
        await userEvent.keyboard('{Enter}');
        await expect.element(savedRow('Juta pass')).toBeVisible();
        await openPageOf('Juta pass');
        expect(page.getByTestId('unsaved-changes').query()).toBeNull();
        expect(service.routes[1].name).toBe('Juta pass');
    });

    test('Share a saved route', async () => {
        const service = signedInService();
        const copied: string[] = [];
        const photoSearches: string[] = [];
        const fetchFn = service.fetch(config.accountUrl, async (input, init) => {
            const url = String(input);
            if (url.startsWith(config.tracksStorageServer) && init?.method === 'POST') {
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
        await routeMenu('Juta', 'Copy link');
        await expect.poll(() => copied, { timeout: 8000 }).toHaveLength(1);
        // the link is the one of the page of this route: no photos that the author did not choose
        expect(photoSearches).toEqual([]);
        expect(copied[0]).toMatch(/\/r\/[\w-]{22}$/u);
        expect(routePage().query()).toBeNull();
        await expect.element(savedRow('Juta')).toBeInTheDocument();
    });

    test('A saved route does not load for sharing', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        service.failures.set(`GET /routes/${service.routes[1].id}`, 'offline');
        await routeMenu('Juta', 'Copy link');
        await expect.element(page.getByText('Route not loaded', { exact: false })).toBeVisible();
        expect(page.getByText('Link copied').query()).toBeNull();
    });

    test('Undo a deletion', async () => {
        const service = signedInService();
        await app(service, { signedIn: true });
        await openSaved();
        await savedRow('Juta').click();
        await expect.element(routePage()).toBeVisible();
        await openSaved();
        await routeMenu('Juta', 'Delete from account');
        await expect.element(page.getByText('Deleted from account')).toBeVisible();
        await expect.element(savedRow('Juta')).not.toBeInTheDocument();
        await openPageOf('Juta');
        await expect.element(bookmark()).not.toHaveAttribute('data-saved');
        await button('Undo').click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await openSaved();
        await expect.element(savedRow('Juta')).toBeVisible();
        expect(service.requests.filter((request) => request.startsWith('DELETE'))).toEqual([]);
    });
});

describe('Account menu', () => {
    async function openMenu(item: string) {
        await openSaved();
        await button('Account').click();
        await expect.element(page.getByText(EMAIL)).toBeVisible();
        await page.getByRole('menuitem', { name: item }).click();
    }

    test('Sign out', async () => {
        const service = signedInService();
        await app(service, { ...withTrack, signedIn: true });
        await bookmark().click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await openMenu('Sign out');
        await expect.element(page.getByText('Signed out')).toBeVisible();
        await openPageOf('Walk');
        await expect.element(bookmark()).not.toHaveAttribute('data-saved');
        await openMapTracks();
        await expect.element(page.getByTestId('account-row').getByRole('button', { name: 'Sign in' })).toBeVisible();
        await expect.poll(() => mapRows().elements()).toHaveLength(1);
    });

    test('Close the account', async () => {
        const service = signedInService();
        await app(service, { ...withTrack, signedIn: true });
        await openMenu('Delete account');
        const dialog = page.getByRole('dialog');
        await expect.element(dialog).toBeVisible();
        // the owner's rule: the data stays, and no text says that it is erased
        expect(dialog.element().textContent).toMatch(/support/i);
        expect(dialog.element().textContent).not.toMatch(/erase|forever|permanent/i);
        await dialog.getByRole('button', { name: 'Delete account' }).click();
        await expect.element(page.getByText('Account closed')).toBeVisible();
        await openMapTracks();
        await expect.poll(() => mapRows().elements()).toHaveLength(1);
        expect(service.routes).toHaveLength(2);
        expect(service.closed.has(EMAIL)).toBe(true);
    });

    test('Old sign-in', async () => {
        const service = signedInService();
        service.failures.set('POST /auth/close-account', { status: 403, code: 'SESSION_NOT_FRESH' });
        await app(service, { signedIn: true });
        await openMenu('Delete account');
        await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
        await button('Sign in again').click();
        await sendCode();
        await enterCode(FAKE_CODE);
        await expect.element(page.getByRole('heading', { name: 'Delete the account?' })).toBeVisible();
    });
});

async function renameOnMap(from: string, to: string) {
    await button(`Actions for ${from}`).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill(to);
    await userEvent.keyboard('{Enter}');
    await expect.element(button(`Actions for ${to}`)).toBeVisible();
}
