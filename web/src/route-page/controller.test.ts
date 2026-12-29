import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { buildCatalog } from '@/layers/catalog';
import { bindAppStore, startAppStore } from '@/state/sync';
import { createTrackActions, type NoticeAction } from '@/tracks/actions';
import storedRoutes from '@/tracks/fixtures/stored-routes.json';
import { geoData, type Track, type TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';
import { trackKey } from '@/tracks/share';
import { createRoutePage, type ShareSheet, systemShareSheet } from './controller';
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
    online?: () => boolean;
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
        openPage: (id, fit) => page.open(id, fit),
    });
    let searches = 0;
    const page = createRoutePage({
        store,
        sources,
        storeRoute: actions.storeRoute,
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
        online: options.online,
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
        searches: () => searches,
        state: () => store.getState(),
        end: () => {
            stop();
            unbind();
        },
    };
}

const keyOf = (data: Parameters<typeof saveNktk>[0]) => trackKey(saveNktk(data));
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
    test('Address of an own route', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        const key = ctx.track().link?.key;
        expect(key).toMatch(/^[\w-]{22}$/u);
        expect(ctx.win.url()).toBe(`/r/${key}`);
        // the key is of the string that goes to the storage
        await settle(1000);
        expect(ctx.uploads).toEqual([key]);
        expect(trackKey(ctx.stored[key as string])).toBe(key);
        ctx.end();
    });

    test('New name', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        const old = ctx.win.url();
        await settle(1000);
        ctx.actions.rename(ctx.track(), 'Omalo loop');
        await settle(2000);
        expect(ctx.win.url()).not.toBe(old);
        expect(ctx.win.url()).toBe(`/r/${ctx.track().link?.key}`);
        // the same entry of the history, and the old version stays in the storage
        expect(ctx.win.entries).toHaveLength(2);
        expect(Object.values(ctx.stored).map((text) => parseNktk(text)[0].name)).toEqual(['Omalo', 'Omalo loop']);
        ctx.end();
    });

    test('a series of changes gives one new address and one upload', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        for (const color of [1, 2, 3]) {
            ctx.actions.setColor(ctx.track(), color);
            await settle(100);
        }
        await settle(3000);
        expect(ctx.uploads).toHaveLength(2);
        ctx.end();
    });

    test('Back to the map', async () => {
        const ctx = setup({ tracks: [route()] });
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
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.win.go(-1);
        ctx.win.go(1);
        expect(shownKey(ctx)).toBe('Omalo');
        expect(ctx.win.url()).toBe(`/r/${ctx.track().link?.key}`);
        expect(ctx.win.entries).toHaveLength(2);
        ctx.end();
    });

    test('the back arrow uses the entry of the map, not a new one', async () => {
        const ctx = setup({ tracks: [route()] });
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
        expect(ctx.state().tracks).toHaveLength(1);
        ctx.end();
    });

    test('Back arrow after a link without a view: one entry, the map with the route', async () => {
        const ctx = setup({ tracks: [route()] });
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
        const ctx = setup({ tracks: [route('A'), route('B')] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.page.open(ctx.tracks[1].id);
        expect(ctx.win.entries).toHaveLength(2);
        expect(ctx.win.url()).toBe(`/r/${ctx.track(ctx.tracks[1].id).link?.key}`);
        ctx.end();
    });

    test('an edit shows the map in the entry of the page, and the page comes back into it', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        ctx.state().setRouteEdit({ trackId: ctx.tracks[0].id, segment: 0 } as never);
        expect(ctx.win.url()).toMatch(/^\/#m=/u);
        ctx.state().updateTrack(ctx.tracks[0].id, { segments: [[...LINE, { lat: 41.9, lng: 45 }]] });
        ctx.state().setRouteEdit(null);
        await settle(400);
        expect(ctx.win.url()).toBe(`/r/${ctx.track().link?.key}`);
        expect(ctx.win.entries).toHaveLength(2);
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
    test('Reload of an own page', async () => {
        const first = setup({ tracks: [route()] });
        first.page.open(first.tracks[0].id);
        await settle(1000);
        const saved = first.track();
        first.end();
        const { id: _, ...data } = saved;
        const ctx = setup({ window: fakeWindow('', first.win.entries, 1), tracks: [data] });
        await settle();
        expect(ctx.state().tracks).toHaveLength(1);
        expect(shownKey(ctx)).toBe('Omalo');
        expect(ctx.loads).toEqual([]);
        // the entry of the map is still below
        ctx.page.close();
        await settle(10);
        expect(ctx.win.index()).toBe(0);
        ctx.end();
    });

    test('Page of a track that the previous version saved', async () => {
        const data = route();
        const ctx = setup({ url: `/r/${keyOf(data)}`, tracks: [data] });
        await settle();
        expect(ctx.state().tracks).toHaveLength(1);
        expect(shownKey(ctx)).toBe('Omalo');
        ctx.end();
    });

    test('Link opened two times', async () => {
        const data = route('Shared');
        const key = keyOf(data);
        const stored = { [key]: saveNktk(data) };
        const first = setup({ url: `/r/${key}`, stored });
        await settle();
        const { id: _, ...track } = first.state().tracks[0];
        first.end();
        const ctx = setup({ url: `/r/${key}`, stored, tracks: [track] });
        await settle();
        expect(ctx.state().tracks).toHaveLength(1);
        expect(ctx.track().link).toMatchObject({ key, received: true });
        // the route is in the storage already
        await settle(3000);
        expect(ctx.uploads).toEqual([]);
        ctx.end();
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

    // links of the first years of nakarte have shorter keys, which are not the md5 of the string
    test('Old link with a key that is not the md5 of the string', async () => {
        const ctx = setup({ url: '/#nktl=-11op7kKJ7rYa', stored: { '-11op7kKJ7rYa': storedRoutes.plain } });
        await settle(3000);
        expect(shownKey(ctx)).toBe('Omalo → Dartlo');
        // `/r/` takes only an md5 key: the route goes to the storage again under it, so the new address works
        const key = trackKey(storedRoutes.plain);
        expect(ctx.win.url()).toBe(`/r/${key}`);
        expect(ctx.uploads).toEqual([key]);
        ctx.end();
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

describe('Upload', () => {
    test('Upload on open', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        expect(ctx.uploads).toEqual([]);
        await settle(1000);
        expect(ctx.uploads).toHaveLength(1);
        expect(ctx.state().routeUpload?.state).toBe('stored');
        await settle(6000);
        expect(ctx.cards).toEqual(ctx.uploads);
        ctx.end();
    });

    test('Page opened again', async () => {
        const ctx = setup({ tracks: [route()] });
        for (let i = 0; i < 2; i += 1) {
            ctx.page.open(ctx.tracks[0].id);
            await settle(8000);
            ctx.page.close();
            await settle(10);
        }
        expect(ctx.uploads).toHaveLength(1);
        expect(ctx.cards).toHaveLength(1);
        ctx.end();
    });

    test('a page that closes at once does not upload', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        await settle(500);
        ctx.page.close();
        await settle(5000);
        expect(ctx.uploads).toEqual([]);
        ctx.end();
    });

    test('Storage does not answer', async () => {
        let status = 500;
        const ctx = setup({ tracks: [route()], status: () => status });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        expect(ctx.state().routeUpload?.state).toBe('failed');
        status = 200;
        ctx.page.retryUpload();
        await settle(10);
        expect(ctx.state().routeUpload?.state).toBe('stored');
        ctx.end();
    });

    test('Connection returns', async () => {
        let online = false;
        const ctx = setup({ tracks: [route()], status: () => (online ? 200 : null), online: () => online });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        expect(ctx.state().routeUpload?.state).toBe('offline');
        online = true;
        window.dispatchEvent(new Event('online'));
        await settle(10);
        expect(ctx.state().routeUpload?.state).toBe('stored');
        ctx.end();
    });

    test('Route is too big', async () => {
        const ctx = setup({ tracks: [route()], status: () => 413 });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        expect(ctx.state().routeUpload?.state).toBe('tooBig');
        ctx.end();
    });

    test('the limit of the storage: the upload waits and starts itself', async () => {
        let status = 429;
        const ctx = setup({ tracks: [route()], status: () => status });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        expect(ctx.state().routeUpload?.state).toBe('waiting');
        status = 200;
        await settle(60_000);
        expect(ctx.state().routeUpload?.state).toBe('stored');
        ctx.end();
    });
});

describe('Photos', () => {
    test('Found photos do not change the link', async () => {
        const ctx = setup({ tracks: [route()], found: PHOTOS });
        ctx.page.open(ctx.tracks[0].id);
        const url = ctx.win.url();
        await settle(1000);
        expect(ctx.state().foundPhotos?.photos).toHaveLength(4);
        expect(ctx.win.url()).toBe(url);
        expect(parseNktk(Object.values(ctx.stored)[0])[0].photos).toBeUndefined();
        ctx.end();
    });

    test('Author removes a photo', async () => {
        const ctx = setup({ tracks: [route()], found: PHOTOS });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        const url = ctx.win.url();
        ctx.page.removePhoto(ctx.track(), PHOTOS[1]);
        await settle(2000);
        expect(ctx.win.url()).not.toBe(url);
        const body = ctx.stored[ctx.track().link?.key as string];
        expect(parseNktk(body)[0].photos?.map((photo) => photo.file)).toEqual([
            'a/ab/1.jpg',
            'a/ab/3.jpg',
            'a/ab/4.jpg',
        ]);
        ctx.notices.at(-1)?.action?.run();
        await settle(400);
        expect(ctx.win.url()).toBe(url);
        ctx.end();
    });

    test('Author removes all photos', async () => {
        const ctx = setup({ tracks: [route()], found: PHOTOS });
        ctx.page.open(ctx.tracks[0].id);
        await settle(1000);
        for (const photo of PHOTOS) {
            ctx.page.removePhoto(ctx.track(), photo);
        }
        await settle(2000);
        const key = ctx.track().link?.key as string;
        ctx.end();
        const receiver = setup({ url: `/r/${key}`, stored: ctx.stored, found: PHOTOS });
        await settle();
        expect(receiver.state().tracks[0].photos).toEqual([]);
        expect(receiver.searches()).toBe(0);
        receiver.end();
    });

    test('Line changed after the choice', async () => {
        const ctx = setup({ tracks: [route('Omalo', { photos: PHOTOS })], found: PHOTOS.slice(1) });
        ctx.page.open(ctx.tracks[0].id);
        await settle();
        expect(ctx.searches()).toBe(0);
        ctx.actions.reverse(ctx.track());
        await settle(2000);
        expect(ctx.searches()).toBe(1);
        expect(ctx.track().photos).toBeUndefined();
        expect(ctx.state().foundPhotos?.photos).toHaveLength(3);
        expect(parseNktk(ctx.stored[ctx.track().link?.key as string])[0].photos).toBeUndefined();
        ctx.end();
    });
});

describe('Share', () => {
    test('Card fails', async () => {
        const ctx = setup({ tracks: [route()], cardStatus: 500 });
        ctx.page.open(ctx.tracks[0].id);
        void ctx.page.share(ctx.track());
        await settle(7000);
        expect(ctx.cards).toHaveLength(1);
        expect(ctx.copied).toEqual([`https://app.test/r/${ctx.track().link?.key}`]);
        expect(ctx.notices.map(({ text }) => text)).toEqual(['Link copied']);
        ctx.end();
    });

    test('Copy the link', async () => {
        const ctx = setup({ tracks: [route()] });
        ctx.page.open(ctx.tracks[0].id);
        void ctx.page.share(ctx.track());
        await settle(7000);
        expect(ctx.copied).toEqual([`https://app.test/r/${ctx.track().link?.key}`]);
        expect(ctx.notices.map(({ text }) => text)).toEqual(['Link copied']);
        // Share and the page send the route one time
        expect(ctx.uploads).toHaveLength(1);
        ctx.end();
    });

    test('Share sheet', async () => {
        const shareSheet = vi.fn(async () => {});
        const ctx = setup({ tracks: [route()], shareSheet });
        ctx.page.open(ctx.tracks[0].id);
        await ctx.page.share(ctx.track());
        expect(shareSheet).toHaveBeenCalledWith({
            title: 'Omalo',
            url: `https://app.test/r/${ctx.track().link?.key}`,
        });
        expect(ctx.copied).toEqual([]);
        expect(ctx.notices).toEqual([]);
        ctx.end();
    });

    test('a closed share sheet is not an error', async () => {
        const shareSheet = async () => Promise.reject(new DOMException('closed', 'AbortError'));
        const ctx = setup({ tracks: [route()], shareSheet });
        await ctx.page.share(ctx.track());
        expect(ctx.notices).toEqual([]);
        expect(ctx.copied).toEqual([]);
        ctx.end();
    });

    test('Storage error on Share', async () => {
        const ctx = setup({ tracks: [route()], status: () => 500 });
        await ctx.page.share(ctx.track());
        expect(ctx.notices.map(({ text }) => text)).toEqual([expect.stringMatching(/^Error making link: /u)]);
        ctx.end();
    });

    test('no access to the clipboard: the dialog has the link', async () => {
        const ctx = setup({ tracks: [route()], writeClipboard: () => Promise.reject(new Error('denied')) });
        void ctx.page.share(ctx.track());
        await settle(7000);
        expect(ctx.state().copyFallback).toMatchObject({ title: 'Link to the route' });
        ctx.end();
    });

    test('a saved route that is not on the map', async () => {
        const ctx = setup();
        void ctx.page.share(Promise.resolve({ ...route('Saved'), id: 'x', visible: true, color: 0 } as Track));
        await settle(7000);
        expect(ctx.copied).toHaveLength(1);
        expect(ctx.state().tracks).toEqual([]);
        expect(shownPage(ctx.state())).toBeNull();
        ctx.end();
    });
});
