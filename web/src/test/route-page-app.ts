import { afterEach, beforeEach } from 'vitest';
import { page } from 'vitest/browser';
import { config } from '@/config';
import '@/index.css';
import { P, routePage } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import type { TrackData } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';
import { trackKey } from '@/tracks/share';

// The common steps of the browser tests of the page of a route in App on a real map (spec route-page).

export const WINDOW = [1280, 720] as const;

export function setupRoutePage() {
    // before `setupApp`: after a test the window gets its size back only when App is unmounted
    beforeEach(() => page.viewport(...WINDOW));
    afterEach(() => page.viewport(...WINDOW));
    setupApp();
}

// far from the default place of the map: the test sees that the map goes to the route
export const LINE = [P(42.36, 45.63), P(42.38, 45.6), P(42.4, 45.61), P(42.43, 45.57)];
export const SPRING = { ...LINE[1], name: 'Spring by the bridge' };

export const ROUTE: TrackData = {
    name: 'Omalo → Dartlo',
    segments: [LINE],
    points: [SPRING],
    description: 'Steep at the start.\nTake water.',
};

export const PLAIN: TrackData = { ...ROUTE, description: undefined };

// The storage of the links and the elevation service: the elevation is (latitude − 42) × 5000, 1800 → 2150 m
export function backend(...tracks: TrackData[]) {
    const body = tracks.map((track) => saveNktk(track)).join('/');
    const stored = new Map([[trackKey(body), body]]);
    const requests: string[] = [];
    const down = { storage: false, elevations: false };
    const fetchStub: typeof fetch = async (input, init) => {
        const url = String(input);
        requests.push(url);
        if (url === config.elevationsServer) {
            if (down.elevations) {
                return new Response(null, { status: 500 });
            }
            const rows = String(init?.body)
                .split('\n')
                .map((row) => ((Number.parseFloat(row) - 42) * 5000).toFixed(2));
            return new Response(rows.join('\n'));
        }
        if (url.startsWith(`${config.tracksStorageServer}/card/`)) {
            return new Response();
        }
        if (!url.startsWith(`${config.tracksStorageServer}/track/`)) {
            throw new TypeError(`no network in tests: ${url}`);
        }
        if (down.storage) {
            return new Response(null, { status: 500 });
        }
        const key = url.slice(url.lastIndexOf('/') + 1);
        if (init?.method === 'POST') {
            stored.set(key, String(init.body));
            return new Response();
        }
        const found = stored.get(key);
        return found === undefined ? new Response(null, { status: 404 }) : new Response(found);
    };
    return { fetch: fetchStub, stored, requests, down, key: trackKey(body) };
}

export type Options = Parameters<typeof renderApp>[2];

export const SHOWN = { tracksOpen: false, routePage: true };

// a received route: the page of its link
export const open = (tracks: TrackData[], options: Options = {}) => {
    const { fetch, key } = backend(...tracks);
    return renderApp(tiles, '#l=O', { fetch, path: `/r/${key}`, ...SHOWN, ...options });
};

// an own route: a track without a link to the storage
export const openOwn = (track: TrackData, options: Options = {}) =>
    renderApp(tiles, `#l=O&nktk=${saveNktk(track)}`, { fetch: backend().fetch, ...SHOWN, ...options });

export const button = (name: string) => routePage().getByRole('button', { name, exact: true });
export const heading = (name: string) => routePage().getByRole('heading', { name, exact: true });
export const description = () => routePage().getByRole('textbox', { name: 'Description' });
export const menuItem = (name: string) => page.getByRole('menuitem', { name, exact: true });

export const row = (name: string) =>
    page.getByRole('list', { name: 'Tracks' }).getByRole('button', { name, exact: true });

export const pathKey = () => /^\/r\/([\w-]{22})$/u.exec(location.pathname)?.[1];
