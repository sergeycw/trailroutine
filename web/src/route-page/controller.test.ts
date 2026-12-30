import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { buildCatalog } from '@/layers/catalog';
import { bindAppStore, startAppStore } from '@/state/sync';
import { createTrackActions, type NoticeAction } from '@/tracks/actions';
import storedRoutes from '@/tracks/fixtures/stored-routes.json';
import { geoData, isReceived, keptTracks, type Track, type TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';
import { trackKey } from '@/tracks/share';
import { createRoutePage, type ShareChoice, type ShareSheet, systemShareSheet } from './controller';
import { shownPage } from './page';

// The page, the address of the map (state/sync.ts) and the track actions together, over a window with a history

const LINE = [
    { lat: 41.7, lng: 44.8 },
    { lat: 41.8, lng: 44.9 },
];
const route = (name = 'Omalo', fields: Partial<Track> = {}) => ({ ...geoData(name, { segments: [LINE] }), ...fields });
const PHOTOS: RoutePhoto[] = ['a/ab/1.jpg', 'a/ab/2.jpg', 'a/ab/3.jpg', 'a/ab/4.jpg'].map((file) => ({
    file,
    lat: 41.7,
    lng: 44.8,
    author: 'Ann',
    licence: 'CC0',
}));
const STORAGE = 'https://tracks.test';

interface HistoryEntry {
    state: unknown;
    url: string;
}

function fakeWindow(url: string, entries: HistoryEntry[] = [{ state: null, url }], at = entries.length - 1) {
    let index = at;
    const listeners = { popstate: new Set<() => void>(), hashchange: new Set<() => void>() };
    const current = () => new URL(entries[index].url, 'https://app.test');
    const resolve = (next: string) => new URL(next, current());
    const relative = ({ pathname, search, hash }: URL) => pathname + search + hash;
    function go(step: number) {
        if (entries[index + step]) {
            const hash = current().hash;
            index += step;
            for (const listener of listeners.popstate) {
                listener();
            }
            if (current().hash !== hash) {
                for (const listener of listeners.hashchange) {
                    listener();
                }
            }
        }
    }
    return {
        location: {
            get hash() {
                return current().hash;
            },
            get pathname() {
                return current().pathname;
            },
            get search() {
                return current().search;
            },
        },
        history: {
            get state() {
                return entries[index].state;
            },
            replaceState: (state: unknown, _: string, next: string) => {
                entries[index] = { state, url: relative(resolve(next)) };
            },
            pushState: (state: unknown, _: string, next: string) => {
                entries.splice(index + 1, entries.length, { state, url: relative(resolve(next)) });
                index += 1;
            },
            back: () => void setTimeout(() => go(-1), 5),
        },
        addEventListener: (type: 'popstate' | 'hashchange', listener: () => void) => listeners[type].add(listener),
        removeEventListener: (type: 'popstate' | 'hashchange', listener: () => void) =>
            listeners[type].delete(listener),
        go,
        entries,
        index: () => index,
        url: () => entries[index].url,
    };
}

interface Options {
    url?: string;
    window?: ReturnType<typeof fakeWindow>;
    tracks?: TrackData[];
    stored?: Record<string, string>;
    status?: () => number | null;
    cardStatus?: number;
    found?: RoutePhoto[];
    shareSheet?: ShareSheet;
    writeClipboard?: (text: Promise<string>) => Promise<void>;
}

function setup(options: Options = {}) {
    const win = options.window ?? fakeWindow(options.url ?? '/#m=10/42/44&l=O');
    const stored: Record<string, string> = { ...options.stored };
    const uploads: string[] = [];
    const loads: string[] = [];
    const cards: string[] = [];
    const notices: { text: string; action?: NoticeAction }[] = [];
    const copied: string[] = [];
    const net: typeof fetch = async (input, init) => {
        const url = String(input);
        const key = url.split('/').at(-1) as string;
        if (url.includes('/card/')) {
            cards.push(key);
            return new Response('', { status: options.cardStatus ?? 200 });
        }
        if (!url.startsWith(`${STORAGE}/track/`)) {
            throw new TypeError('no network');
        }
        const status = options.status?.() ?? 200;
        if (options.status && options.status() === null) {
            throw new TypeError('no network');
        }
        if (init?.method === 'POST') {
            uploads.push(key);
            if (status === 200) {
                stored[key] = String(init.body);
            }
            return new Response('', { status });
        }
        loads.push(key);
        if (status !== 200) {
            return new Response('', { status });
        }
        return key in stored ? new Response(stored[key]) : new Response('', { status: 404 });
    };
    const sources = { fetch: net, corsProxyUrl: '', tracksStorageServer: STORAGE, elevationsServer: '' };
    const store = startAppStore({
        catalog: buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' }),
        corsProxyUrl: 'https://proxy.test/',
        defaultView: { lat: 42, lng: 44, zoom: 9 },
        hash: win.location.hash.slice(1),
        storage: null,
    });
    const notify = (text: string, _type?: unknown, action?: NoticeAction) => void notices.push({ text, action });
    const writeClipboard =
        options.writeClipboard ??
        (async (text: Promise<string>) => {
            copied.push(await text);
        });
    const actions = createTrackActions({
        store,
        sources,
        notify,
        location: () => ({ origin: 'https://app.test', pathname: '/', hash: win.location.hash }),
        writeClipboard,
        openReceived: (route, fit, inPlace) => page.openReceived(route, fit, inPlace),
    });
    const prepared: string[] = [];
    let searches = 0;
    const page = createRoutePage({
        store,
        sources,
        storeRoute: actions.storeRoute,
        prepareCard: (track) => void prepared.push(track.id),
        findPhotos: async (_track, onFound) => {
            searches += 1;
            onFound(options.found ?? []);
        },
        notify,
        window: win,
        origin: () => 'https://app.test',
        writeClipboard,
        shareSheet: options.shareSheet ?? null,
        restored: Promise.resolve(),
    });
    const tracks = store.getState().addTracks(options.tracks ?? []);
    const stop = page.start();
    const unbind = bindAppStore(store, win, null, actions.openTrackParams);
    const track = (id = tracks[0]?.id) => store.getState().tracks.find((item) => item.id === id) as Track;
    return {
        win,
        store,
        actions,
        page,
        tracks,
        track,
        stored,
        uploads,
        loads,
        cards,
        notices,
        copied,
        prepared,
        searches: () => searches,
        state: () => store.getState(),
        end: () => {
            stop();
            unbind();
        },
    };
}

const keyOf = (data: Parameters<typeof saveNktk>[0]) => trackKey(saveNktk(data));
// a route that this browser saved from its link: only such a route opens the page again
const fromLink = (data: TrackData): TrackData => ({
    ...data,
    fromLink: true,
    link: { key: keyOf(data), stored: true },
});
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const shownKey = (ctx: ReturnType<typeof setup>) => {
    const shown = shownPage(ctx.state());
    return shown && 'track' in shown ? shown.track.name : shown;
};

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', new EventTarget());
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('System share sheet', () => {
    const browser = (share: unknown, coarse: boolean) => {
        vi.stubGlobal('navigator', { share });
        vi.stubGlobal('window', {
            matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' && coarse }),
        });
    };

    test('only a phone with a share sheet uses it', async () => {
        const share = vi.fn(async () => {});
        browser(share, false);
        expect(systemShareSheet()).toBeNull();
        browser(undefined, true);
        expect(systemShareSheet()).toBeNull();
        browser(share, true);
        const data = { title: 'Omalo', url: 'https://app.test/r/key' };
        await systemShareSheet()?.(data);
        expect(share).toHaveBeenCalledWith(data);
    });
});

describe('Address of the page', () => {
    test('Page of a saved route', async () => {
        const ctx = setup({ tracks: [fromLink(route())] });
        ctx.page.open(ctx.tracks[0].id);
        await settle(10);
        expect(ctx.win.url()).toBe(`/r/${keyOf(route())}`);
        expect(ctx.win.entries).toHaveLength(2);
        expect(ctx.loads).toEqual([]);
        ctx.end();
    });

    test('a changed route has no address in the storage', async () => {
        const ctx = setup({ tracks: [fromLink(route())] });
        ctx.actions.rename(ctx.track(), 'Omalo loop');
        ctx.page.open(ctx.tracks[0].id);
        await settle(3000);
        expect(shownKey(ctx)).toBe('Omalo loop');
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });

    test('Back to the map', async () => {
        const ctx = setup({ tracks: [fromLink(route())] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.state().setView({ lat: 41.75, lng: 44.85, zoom: 12 });
        await settle(400);
        expect(ctx.win.url()).toMatch(/^\/r\//u);
        ctx.win.go(-1);
        expect(shownPage(ctx.state())).toBeNull();
        expect(ctx.state().viewRequest?.view ?? ctx.state().viewRequest).toMatchObject({ lat: 42, lng: 44 });
        ctx.end();
    });

    test('Forward to the page', async () => {
        const ctx = setup({ tracks: [fromLink(route())] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.win.go(-1);
        ctx.win.go(1);
        expect(shownKey(ctx)).toBe('Omalo');
        expect(ctx.win.url()).toBe(`/r/${ctx.track().link?.key}`);
        expect(ctx.win.entries).toHaveLength(2);
        ctx.end();
    });

    test('the back arrow uses the entry of the map, not a new one', async () => {
        const ctx = setup({ tracks: [fromLink(route())] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.page.close();
        await settle(10);
        expect(ctx.win.index()).toBe(0);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        expect(shownPage(ctx.state())).toBeNull();
        ctx.end();
    });

    test('Back arrow after a link', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const ctx = setup({ url: `/r/${key}`, stored: { [key]: saveNktk(data) } });
        await settle();
        expect(shownKey(ctx)).toBe('Shared');
        ctx.page.close();
        await settle(10);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        expect(ctx.win.entries).toHaveLength(1);
        // the user did not save the route: nothing of it stays
        expect(ctx.state().tracks).toEqual([]);
        ctx.end();
    });

    test('Back arrow after a link without a view: one entry, the map with the route', async () => {
        const ctx = setup({ tracks: [fromLink(route())] });
        ctx.page.open(ctx.tracks[0].id, true, true);
        expect(ctx.win.url()).toBe(`/r/${ctx.track(ctx.tracks[0].id).link?.key}`);
        expect(ctx.win.entries).toHaveLength(1);
        ctx.page.close();
        await settle(10);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        expect(ctx.win.entries).toHaveLength(1);
        // the next page is again above the map
        ctx.page.open(ctx.tracks[0].id);
        expect(ctx.win.entries).toHaveLength(2);
        ctx.end();
    });

    test('the page of another route takes the entry of the first', () => {
        const ctx = setup({ tracks: [fromLink(route('A')), fromLink(route('B'))] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.page.open(ctx.tracks[1].id);
        expect(ctx.win.entries).toHaveLength(2);
        expect(ctx.win.url()).toBe(`/r/${ctx.track(ctx.tracks[1].id).link?.key}`);
        ctx.end();
    });

    test('Edit from the page', async () => {
        const ctx = setup({ tracks: [route()] });
        const { id } = ctx.tracks[0];
        ctx.page.open(id);
        ctx.state().setRouteEdit({ trackId: id, segment: 0 } as never);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        ctx.state().updateTrack(id, { segments: [[...LINE, { lat: 41.9, lng: 45 }]] });
        ctx.state().setRouteEdit(null);
        await settle(3000);
        // after the edit the map has the card, and the new line goes nowhere
        expect(shownPage(ctx.state())).toBeNull();
        expect(ctx.state().selected?.trackId).toBe(id);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });

    test('a deleted route gives the map', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.actions.remove(ctx.track());
        await settle(10);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        ctx.end();
    });
});

describe('Reload and links', () => {
    test('Reload of a received page', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const stored = { [key]: saveNktk(data) };
        const first = setup({ url: `/r/${key}`, stored, tracks: [route('Mine')] });
        await settle();
        first.end();
        const ctx = setup({ window: fakeWindow('', first.win.entries, 0), stored, tracks: [route('Mine')] });
        await settle();
        expect(shownKey(ctx)).toBe('Shared');
        expect(isReceived(ctx.state().tracks[1])).toBe(true);
        expect(ctx.state().tracks.map(({ name }) => name)).toEqual(['Mine', 'Shared']);
        ctx.end();
    });

    test('Reload of a page whose link holds the route', async () => {
        const link = `nktk=${saveNktk(route('Shared'))}`;
        const first = setup({ url: `/#m=10/42/44&${link}` });
        await settle(10);
        expect(shownKey(first)).toBe('Shared');
        // the storage does not have the route: its link stays in the address
        expect(first.win.url()).toContain(link);
        expect(first.win.url()).toMatch(/^\/#m=/u);
        first.end();
        const ctx = setup({ window: fakeWindow('', first.win.entries, first.win.index()) });
        await settle(10);
        expect(shownKey(ctx)).toBe('Shared');
        expect(ctx.state().tracks).toHaveLength(1);
        ctx.page.close();
        await settle(10);
        expect(ctx.win.url()).not.toContain('nktk');
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });

    test('Own link', async () => {
        const data = route();
        // the previous version kept no key in the track
        for (const track of [data, { ...data, link: { key: keyOf(data), stored: true } }]) {
            const ctx = setup({ url: `/r/${keyOf(data)}`, tracks: [track] });
            await settle(10);
            expect(ctx.state().tracks).toHaveLength(1);
            expect(shownPage(ctx.state())).toBeNull();
            expect(ctx.state().selected?.trackId).toBe(ctx.tracks[0].id);
            expect(ctx.win.url()).toMatch(/^\/#m=/u);
            expect(ctx.loads).toEqual([]);
            expect(ctx.notices).toEqual([]);
            ctx.end();
        }
    });

    test('Link opened two times', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const stored = { [key]: saveNktk(data) };
        const first = setup({ url: `/r/${key}`, stored });
        await settle();
        first.page.save(first.state().tracks[0]);
        const { id: _, ...track } = first.state().tracks[0];
        first.end();
        for (const url of [`/r/${key}`, `/#nktl=${key}`]) {
            const ctx = setup({ url, stored, tracks: [track] });
            await settle(10);
            expect(ctx.state().tracks).toHaveLength(1);
            expect(shownPage(ctx.state())).toBeNull();
            expect(ctx.state().selected?.trackId).toBe(ctx.tracks[0].id);
            expect(isReceived(ctx.track())).toBe(false);
            expect(ctx.uploads).toEqual([]);
            ctx.end();
        }
    });

    test('Old link nktl with one route', async () => {
        const data = route('Shared', { description: 'Two days', photos: PHOTOS });
        const key = keyOf(data);
        const ctx = setup({ url: `/#nktl=${key}`, stored: { [key]: saveNktk(data) } });
        await settle();
        expect(ctx.win.url()).toBe(`/r/${key}`);
        expect(ctx.state().tracks[0]).toMatchObject({ name: 'Shared', description: 'Two days' });
        expect(ctx.state().tracks[0].photos).toHaveLength(4);
        expect(ctx.searches()).toBe(0);
        ctx.end();
    });

    test('Stored route of the previous version', async () => {
        const text = storedRoutes.withPhotos;
        const key = trackKey(text);
        for (const url of [`/r/${key}`, `/#nktl=${key}`]) {
            const ctx = setup({ url, stored: { [key]: text } });
            await settle(3000);
            expect(ctx.win.url()).toBe(`/r/${key}`);
            const [track] = ctx.state().tracks;
            expect(track).toMatchObject({
                name: 'Omalo → Dartlo',
                description: 'Water at the bridge.\nTents after the ford.',
            });
            expect(track.segments[0]).toHaveLength(4);
            expect(track.photos?.map(({ author }) => author)).toEqual(['Author 1', 'Author 2', 'Author 3']);
            expect(ctx.uploads).toEqual([]);
            ctx.end();
        }
    });

    test('Reload during a slow request of the route', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const stored = { [key]: saveNktk(data) };
        for (const url of [`/r/${key}`, `/#nktl=${key}`, `/#m=10/42/44&l=O&nktl=${key}`]) {
            const first = setup({ url, stored });
            // the storage has not answered yet
            expect(first.state().tracks).toEqual([]);
            expect(first.win.url()).toContain(key);
            expect(first.win.url().includes('m=')).toBe(url.includes('m='));
            first.end();
            const again = setup({ window: fakeWindow('', first.win.entries, first.win.index()), stored });
            await settle(10);
            expect(shownKey(again)).toBe('Shared');
            expect(again.win.url()).toBe(`/r/${key}`);
            // the map below the page has no link in its address
            expect(again.win.entries.map((entry) => entry.url).join()).not.toContain('nktl');
            again.end();
        }
    });

    // links of the first years of nakarte have shorter keys, which are not the md5 of the string
    test('Old link with a key that is not the md5 of the string', async () => {
        const url = '/#nktl=-11op7kKJ7rYa';
        const stored = { '-11op7kKJ7rYa': storedRoutes.plain };
        const ctx = setup({ url, stored });
        await settle(3000);
        expect(shownKey(ctx)).toBe('Omalo → Dartlo');
        // `/r/` takes only an md5 key, and nothing goes to the storage: the old link stays in the address
        expect(ctx.win.url()).toMatch(/^\/#m=.*&nktl=-11op7kKJ7rYa$/u);
        expect(ctx.uploads).toEqual([]);
        ctx.end();
        const again = setup({ window: fakeWindow('', ctx.win.entries, ctx.win.index()), stored });
        await settle(10);
        expect(shownKey(again)).toBe('Omalo → Dartlo');
        again.end();
    });

    test('Several keys in one old link', async () => {
        const [a, b] = [saveNktk(route('A')), saveNktk(route('B'))];
        const ctx = setup({
            url: `/#nktl=${trackKey(a)}/${trackKey(b)}`,
            stored: { [trackKey(a)]: a, [trackKey(b)]: b },
        });
        await settle(10);
        expect(ctx.state().tracks.map((track) => track.name)).toEqual(['A', 'B']);
        expect(shownPage(ctx.state())).toBeNull();
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        ctx.end();
    });

    test('Stored string with several tracks', async () => {
        const text = `${saveNktk(route('A'))}/${saveNktk(route('B'))}`;
        const key = trackKey(text);
        for (const url of [`/r/${key}`, `/#nktl=${key}`]) {
            const ctx = setup({ url, stored: { [key]: text } });
            await settle(10);
            expect(ctx.state().tracks.map((track) => track.name)).toEqual(['A', 'B']);
            expect(shownPage(ctx.state())).toBeNull();
            expect(ctx.win.url()).toMatch(/^\/#m=/u);
            ctx.end();
        }
    });

    test('Unknown key', async () => {
        const ctx = setup({ url: '/r/abcdefghij_KLMNOP-1234' });
        await settle();
        expect(shownPage(ctx.state())).toMatchObject({ state: 'missing' });
        ctx.end();
    });

    test('Storage is down', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        let status = 500;
        const ctx = setup({ url: `/r/${key}`, stored: { [key]: saveNktk(data) }, status: () => status });
        await settle();
        expect(shownPage(ctx.state())).toMatchObject({ state: 'failed' });
        status = 200;
        await ctx.page.openKey(key);
        expect(shownKey(ctx)).toBe('Shared');
        ctx.end();
    });
});

describe('Received route', () => {
    const open = async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const ctx = setup({ url: `/r/${key}`, stored: { [key]: saveNktk(data) }, tracks: [route('Mine')] });
        await settle();
        expect(shownKey(ctx)).toBe('Shared');
        return { ctx, key };
    };
    const listed = (ctx: ReturnType<typeof setup>) => keptTracks(ctx.state().tracks).map(({ name }) => name);

    test('Add to tracks', async () => {
        const { ctx, key } = await open();
        expect(listed(ctx)).toEqual(['Mine']);
        const received = ctx.state().tracks[1];
        ctx.page.save(received);
        await settle(10);
        expect(listed(ctx)).toEqual(['Mine', 'Shared']);
        expect(shownPage(ctx.state())).toBeNull();
        expect(ctx.state().selected?.trackId).toBe(received.id);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        expect(ctx.track(received.id).fromLink).toBe(true);
        expect(ctx.notices).toEqual([]);
        // the link of the route stays: `Share` sends nothing again
        expect(ctx.track(received.id).link).toMatchObject({ key, stored: true });
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });

    test('Page closed without Add to tracks', async () => {
        const { ctx } = await open();
        ctx.page.close();
        await settle(10);
        expect(ctx.state().tracks.map(({ name }) => name)).toEqual(['Mine']);
        expect(ctx.state().selected).toBeNull();
        expect(ctx.notices.map(({ text, action }) => [text, action?.label])).toEqual([['Route not added', 'Add']]);
        ctx.end();
    });

    test('Add in the notice', async () => {
        const { ctx, key } = await open();
        ctx.page.close();
        await settle(10);
        ctx.notices[0].action?.run();
        await settle(10);
        expect(listed(ctx)).toEqual(['Mine', 'Shared']);
        const track = ctx.state().tracks[1];
        expect(track).toMatchObject({ fromLink: true, link: { key, stored: true } });
        expect(ctx.state().selected?.trackId).toBe(track.id);
        expect(shownPage(ctx.state())).toBeNull();
        expect(ctx.notices).toHaveLength(1);
        ctx.end();
    });

    test('Save in the notice after the link opened again', async () => {
        const { ctx, key } = await open();
        ctx.page.close();
        await settle(10);
        await ctx.page.openKey(key);
        ctx.notices[0].action?.run();
        await settle(10);
        expect(listed(ctx)).toEqual(['Mine', 'Shared']);
        expect(ctx.state().tracks).toHaveLength(2);
        ctx.end();
    });

    test('Another page takes the place of a received route', async () => {
        const { ctx } = await open();
        ctx.page.open(ctx.tracks[0].id);
        expect(ctx.state().tracks.map(({ name }) => name)).toEqual(['Mine']);
        expect(shownKey(ctx)).toBe('Mine');
        ctx.end();
    });

    test('Forward to a received route after the way back', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const ctx = setup({ url: '/#m=10/42/44', stored: { [key]: saveNktk(data) } });
        ctx.actions.openTrackParams([['nktl', [key]]], false);
        await settle(10);
        expect(shownKey(ctx)).toBe('Shared');
        ctx.win.go(-1);
        expect(ctx.state().tracks).toEqual([]);
        ctx.win.go(1);
        await settle(10);
        expect(shownKey(ctx)).toBe('Shared');
        ctx.end();
    });

    test('Forward to a received route that only its link holds', async () => {
        const ctx = setup({ url: '/#m=10/42/44' });
        ctx.actions.openTrackParams([['nktk', saveNktk(route('Shared')).split('/')]], false);
        await settle(10);
        expect(shownKey(ctx)).toBe('Shared');
        ctx.win.go(-1);
        expect(ctx.state().tracks).toEqual([]);
        ctx.win.go(1);
        await settle(10);
        expect(shownKey(ctx)).toBe('Shared');
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });
});

describe('Share dialog', () => {
    // presses the main button: the picture for messengers can take up to 6 s
    const press = async (ctx: ReturnType<typeof setup>, choice: Partial<ShareChoice> = {}) => {
        const track = ctx.state().sharing as Track;
        const done = ctx.page.shareRoute(track, { description: track.description ?? '', ...choice });
        await settle(7000);
        return done;
    };
    const opened = async (options: Options = {}) => {
        const ctx = setup({ tracks: [route()], ...options });
        await ctx.page.openShare(ctx.track());
        await settle(5000);
        return ctx;
    };
    const sent = (ctx: ReturnType<typeof setup>) => parseNktk(ctx.stored[ctx.uploads.at(-1) as string])[0];

    test('Look at a route', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.actions.showTrack(ctx.track());
        await settle(5000);
        expect(ctx.state().selected?.trackId).toBe(ctx.tracks[0].id);
        expect(ctx.uploads).toEqual([]);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        ctx.end();
    });

    test('Nothing goes to the storage before the press', async () => {
        const ctx = await opened({ found: PHOTOS });
        expect(ctx.state().sharing?.id).toBe(ctx.tracks[0].id);
        // the photos and the picture for messengers start with the dialog
        expect(ctx.state().foundPhotos?.photos).toHaveLength(4);
        expect(ctx.prepared).toEqual([ctx.tracks[0].id]);
        ctx.page.closeShare(ctx.track());
        await settle(5000);
        expect(ctx.state().sharing).toBeNull();
        expect(ctx.uploads).toEqual([]);
        expect(ctx.cards).toEqual([]);
        ctx.end();
    });

    test('Copy the link', async () => {
        const ctx = await opened();
        expect(await press(ctx)).toBe(true);
        expect(ctx.uploads).toHaveLength(1);
        expect(ctx.copied).toEqual([`https://app.test/r/${ctx.uploads[0]}`]);
        expect(ctx.notices.map(({ text }) => text)).toEqual(['Link copied']);
        expect(ctx.cards).toEqual(ctx.uploads);
        // the map and its address stay
        expect(shownPage(ctx.state())).toBeNull();
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        ctx.end();
    });

    test('Second share of the same route', async () => {
        const ctx = await opened();
        await press(ctx);
        await press(ctx);
        expect(ctx.copied).toHaveLength(2);
        expect(ctx.uploads).toHaveLength(1);
        expect(ctx.cards).toHaveLength(1);
        ctx.end();
    });

    test('Description', async () => {
        const ctx = await opened();
        await press(ctx, { description: '  Water at the bridge\n' });
        expect(sent(ctx).description).toBe('Water at the bridge');
        // the text stays with the route: the next dialog shows it
        expect(ctx.track().description).toBe('Water at the bridge');
        const first = ctx.copied[0];
        await press(ctx, { description: '' });
        expect(sent(ctx).description).toBeUndefined();
        expect(ctx.track().description).toBeUndefined();
        expect(ctx.copied[1]).not.toBe(first);
        ctx.end();
    });

    test('Photos of the dialog are in the link', async () => {
        const ctx = await opened({ found: PHOTOS });
        await press(ctx, { foundPhotos: PHOTOS });
        expect(sent(ctx).photos).toHaveLength(4);
        // the route itself does not change: a route of the account gets no «Save changes»
        expect(ctx.track().photos).toBeUndefined();
        // the key of the link stays with the route, so the own link shows the card and makes no copy
        const [key] = ctx.uploads;
        expect(ctx.track().link).toEqual({ key, stored: true });
        await ctx.page.openKey(key);
        expect(ctx.state().tracks).toHaveLength(1);
        expect(ctx.state().selected?.trackId).toBe(ctx.track().id);
        ctx.end();
        const receiver = setup({ url: `/r/${key}`, stored: ctx.stored, found: PHOTOS.slice(2) });
        await settle();
        expect(receiver.state().tracks[0].photos).toHaveLength(4);
        expect(receiver.searches()).toBe(0);
        receiver.end();
    });

    test('Received route goes on with the same link', async () => {
        const link = { key: 'A'.repeat(22), stored: true };
        const ctx = await opened({ tracks: [route('Omalo', { link, fromLink: true })], found: PHOTOS });
        await press(ctx, { foundPhotos: PHOTOS });
        expect(ctx.copied.at(-1)).toContain(link.key);
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });

    test('Author removes a photo', async () => {
        const ctx = await opened({ found: PHOTOS });
        const kept = PHOTOS.filter((_, index) => index !== 1);
        await press(ctx, { photos: kept });
        const files = ['a/ab/1.jpg', 'a/ab/3.jpg', 'a/ab/4.jpg'];
        expect(sent(ctx).photos?.map((photo) => photo.file)).toEqual(files);
        expect(ctx.track().photos?.map((photo) => photo.file)).toEqual(files);
        ctx.end();
    });

    test('Author removes all photos', async () => {
        const ctx = await opened({ found: PHOTOS });
        await press(ctx, { photos: [] });
        const [key] = ctx.uploads;
        ctx.end();
        const receiver = setup({ url: `/r/${key}`, stored: ctx.stored, found: PHOTOS });
        await settle();
        expect(receiver.state().tracks[0].photos).toEqual([]);
        expect(receiver.searches()).toBe(0);
        receiver.end();
    });

    test('Line changed after the choice', async () => {
        const ctx = setup({ tracks: [route('Omalo', { photos: PHOTOS })], found: PHOTOS.slice(1) });
        await ctx.page.openShare(ctx.track());
        await settle();
        expect(ctx.searches()).toBe(0);
        ctx.actions.reverse(ctx.track());
        await settle(10);
        expect(ctx.searches()).toBe(1);
        expect(ctx.track().photos).toBeUndefined();
        expect(ctx.state().foundPhotos?.photos).toHaveLength(3);
        ctx.end();
    });

    test('Card fails', async () => {
        const ctx = await opened({ cardStatus: 500 });
        expect(await press(ctx)).toBe(true);
        expect(ctx.cards).toHaveLength(1);
        expect(ctx.copied).toEqual([`https://app.test/r/${ctx.uploads[0]}`]);
        expect(ctx.notices.map(({ text }) => text)).toEqual(['Link copied']);
        ctx.end();
    });

    test('Share sheet', async () => {
        const shareSheet = vi.fn(async () => {});
        const ctx = await opened({ shareSheet });
        expect(await press(ctx)).toBe(true);
        expect(shareSheet).toHaveBeenCalledWith({ title: 'Omalo', url: `https://app.test/r/${ctx.uploads[0]}` });
        expect(ctx.copied).toEqual([]);
        expect(ctx.notices).toEqual([]);
        ctx.end();
    });

    test('a closed share sheet is not an error', async () => {
        const shareSheet = async () => Promise.reject(new DOMException('closed', 'AbortError'));
        const ctx = await opened({ shareSheet });
        // the dialog stays open
        expect(await press(ctx)).toBe(false);
        expect(ctx.notices).toEqual([]);
        expect(ctx.copied).toEqual([]);
        ctx.end();
    });

    test('Storage error', async () => {
        const ctx = await opened({ status: () => 500 });
        expect(await press(ctx, { description: 'Two days' })).toBe(false);
        expect(ctx.notices.map(({ text }) => text)).toEqual([expect.stringMatching(/^Error making link: /u)]);
        expect(ctx.track().description).toBe('Two days');
        ctx.end();
    });

    test('Route is too big', async () => {
        const ctx = await opened({ status: () => 413 });
        expect(await press(ctx)).toBe(false);
        expect(ctx.notices.map(({ text }) => text)).toEqual(['Error making link: track is too big']);
        expect(ctx.copied).toEqual([]);
        ctx.end();
    });

    test('no access to the clipboard: the dialog has the link', async () => {
        const ctx = await opened({ writeClipboard: () => Promise.reject(new Error('denied')) });
        await press(ctx);
        expect(ctx.state().copyFallback).toMatchObject({ title: 'Link to the route' });
        ctx.end();
    });

    test('Saved route that is not on the map', async () => {
        const ctx = setup();
        const saved = { ...route('Saved'), id: 'x', visible: true, color: 0 } as Track;
        await ctx.page.openShare(Promise.resolve(saved));
        await settle(10);
        await press(ctx, { description: 'Two days' });
        expect(sent(ctx)).toMatchObject({ name: 'Saved', description: 'Two days' });
        expect(ctx.copied).toHaveLength(1);
        expect(ctx.state().tracks).toEqual([]);
        ctx.end();
    });
});
