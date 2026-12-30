import { beforeEach, expect } from 'vitest';
import { page } from 'vitest/browser';
import { config } from '@/config';
import '@/index.css';
import { type FakeAccount, fakeAccount } from '@/test/fake-account';
import { cardOf, P } from '@/test/map-events';
import { openTracks, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import type { LatLng } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';

// The common steps of the browser tests of the sign-in and the saved routes in App.

export function setupAccount() {
    beforeEach(() => sessionStorage.clear());
    setupApp();
}

export const VIEW = '#m=14/41.695/44.785&l=O';
export const EMAIL = 'hiker@example.com';
export const WEST = [P(41.69, 44.775), P(41.699, 44.775)];
export const EAST = [P(41.69, 44.795), P(41.699, 44.795)];
export const line = (name: string, segment: LatLng[]) => saveNktk({ name, segments: [segment], points: [] });

export const ROUTES = [
    { name: 'Gergeti', nktk: line('Gergeti', WEST) },
    { name: 'Juta', nktk: line('Juta', EAST) },
];

// the storage of the links takes each route: its errors on the page have their own tests (RoutePageLink.browser.test.tsx)
export const noNetwork: typeof fetch = async (input) => {
    if (String(input).startsWith(config.tracksStorageServer)) {
        return new Response('');
    }
    throw new TypeError(`no network in tests: ${String(input)}`);
};

// signedIn: the browser remembers a sign-in, as after a sign-in on the last visit
export function app(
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

export const withTrack = { hash: `&nktk=${line('Walk', WEST)}`, tracksOpen: false };
export const signedInService = () => fakeAccount({ email: EMAIL, routes: ROUTES });
export const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
// the save of the route in its card: a button, or the word «Saved»
export const saveButton = () => page.getByTestId('save-route');
export const savedMark = () => page.getByTestId('route-saved');
export const signInWindow = () => page.getByTestId('sign-in');
export const savedPanel = () => page.getByTestId('saved-routes');
export const mapRows = () => page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');

export async function sendCode() {
    await signInWindow().getByRole('textbox', { name: 'Email' }).fill(EMAIL);
    await button('Send code').click();
    await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeVisible();
}

export const enterCode = (code: string) => page.getByRole('textbox', { name: 'Code' }).fill(code);

// from the saved routes back to the tracks of the map
export async function openMapTracks() {
    if (savedPanel().query()) {
        await button('Back').click();
    }
    await openTracks();
}

export async function openCardOf(name: string) {
    await openMapTracks();
    await mapRows().getByRole('button', { name, exact: true }).click();
    await expect.element(cardOf(name)).toBeVisible();
}

export async function openSaved() {
    await openMapTracks();
    await button(/^Saved( \d+)?$/).click();
    await expect.element(savedPanel()).toBeVisible();
}
