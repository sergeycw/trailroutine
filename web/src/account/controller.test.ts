import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { buildCatalog } from '@/layers/catalog';
import { EMPTY_SETTINGS } from '@/layers/settings';
import { createAppStore } from '@/state/store';
import { FAKE_CODE, type FakeAccount, fakeAccount } from '@/test/fake-account';
import { memoryStorage } from '@/test/memory-storage';
import type { NoticeAction } from '@/tracks/actions';
import type { TrackData } from '@/tracks/model';
import { createAccountApi } from './api';
import { createAccount, isInAccount } from './controller';
import { type SignInReturn, takeSignInReturn } from './return';
import { hasUnsavedChanges, readRouteString, routeString } from './saved-route';

const URL = 'https://account.example';
const EMAIL = 'hiker@example.com';
const HINT = { 'nakarte-web:account': '1' };

const TRACK: TrackData = {
    name: 'Gergeti',
    segments: [
        [
            { lat: 42.65, lng: 44.62 },
            { lat: 42.66, lng: 44.64 },
        ],
    ],
    points: [],
    color: 1,
};
const OTHER: TrackData = { ...TRACK, name: 'Juta', color: 2 };

let page: EventTarget;
beforeEach(() => {
    page = new EventTarget();
    vi.stubGlobal('window', page);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

function setup(
    service: FakeAccount,
    options: { signedIn?: boolean; signInReturn?: SignInReturn; session?: Storage; tracks?: TrackData[] } = {},
) {
    const store = createAppStore({
        catalog: buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.example/' }),
        corsProxyUrl: 'https://proxy.example/',
        settings: EMPTY_SETTINGS,
        selection: { base: 'O', overlays: [] },
        view: { lat: 42.65, lng: 44.62, zoom: 10 },
    });
    const storage = memoryStorage(options.signedIn ? HINT : {});
    const session = options.session ?? memoryStorage();
    const notices: { text: string; action?: NoticeAction }[] = [];
    const pages: string[] = [];
    const noNetwork: typeof fetch = async (input) => {
        throw new TypeError(`no network: ${String(input)}`);
    };
    const account = createAccount({
        store,
        api: createAccountApi(URL, service.fetch(URL, noNetwork)),
        notify: (text, _type, action) => notices.push({ text, action }),
        mapHash: () => '#m=10/42.65/44.62',
        openRoute: (track) => store.getState().selectTrack(track.id),
        openPage: (url) => pages.push(url),
        storage,
        session,
        stats: async () => ({ ascent: 100, descent: 50 }),
    });
    const [track] = store.getState().addTracks(options.tracks ?? [TRACK]);
    account.start(options.signInReturn ?? null, Promise.resolve());
    const current = (id = track.id) => {
        const found = store.getState().tracks.find((item) => item.id === id);
        if (!found) {
            throw new Error(`no track ${id}`);
        }
        return found;
    };
    return {
        store,
        account,
        storage,
        session,
        notices,
        pages,
        track,
        current,
        state: account.store.getState,
        texts: () => notices.map(({ text }) => text),
    };
}

async function signedIn(service = fakeAccount({ email: EMAIL }), options: Parameters<typeof setup>[1] = {}) {
    const app = setup(service, { ...options, signedIn: true });
    await vi.waitFor(() => expect(app.state().routes).not.toBeNull());
    return app;
}

describe('without a sign-in', () => {
    test('the service gets no request, and a save opens the sign-in window', async () => {
        const service = fakeAccount();
        const app = setup(service);
        await app.account.save(app.track.id);
        await Promise.resolve();
        expect(service.requests).toEqual([]);
        expect(app.state()).toMatchObject({ status: 'out', dialog: { kind: 'sign-in' } });
    });

    test('a link with an error says nothing', async () => {
        const app = setup(fakeAccount(), { signInReturn: { error: 'access_denied', purpose: null } });
        await new Promise((resolve) => setTimeout(resolve));
        expect(app.state().dialog).toBeNull();
    });
});

describe('sign-in', () => {
    test('Sign-in with a code: the save that waited completes', async () => {
        const service = fakeAccount();
        const app = setup(service);
        await app.account.save(app.track.id);
        expect(await app.account.sendCode(EMAIL)).toBeNull();
        expect(await app.account.signIn(EMAIL, '000000')).toBe('INVALID_CODE');
        expect(await app.account.signIn(EMAIL, FAKE_CODE)).toBeNull();
        await vi.waitFor(() => expect(app.texts()).toEqual(['Saved in your account']));
        expect(service.routes).toHaveLength(1);
        expect(service.routes[0]).toMatchObject({ name: 'Gergeti', nktk: routeString(app.track), ascent: 100 });
        expect(app.state()).toMatchObject({ status: 'in', email: EMAIL, dialog: null });
        expect(isInAccount(app.current(), app.state())).toBe(true);
        expect(app.storage.getItem('nakarte-web:account')).toBe('1');
        expect(JSON.stringify([...Array(app.storage.length).keys()].map((i) => app.storage.key(i)))).not.toContain('@');
    });

    test('Sign in from the list: the saved routes open', async () => {
        const app = setup(fakeAccount({ routes: [{ name: 'Juta', nktk: 'x' }] }));
        app.account.openSignIn({ kind: 'list' });
        await app.account.sendCode(EMAIL);
        await app.account.signIn(EMAIL, FAKE_CODE);
        await vi.waitFor(() => expect(app.state().routes).toHaveLength(1));
        expect(app.store.getState().tracksPanel).toBe('saved');
    });

    test('with Google: the save completes once after the return, the track is on the map once', async () => {
        const service = fakeAccount();
        const before = setup(service);
        await before.account.save(before.track.id);
        await before.account.signInWithGoogle();
        expect(before.pages).toHaveLength(1);
        service.signInAs(EMAIL);
        const signInReturn = takeSignInReturn(
            { pathname: '/', search: '', hash: '' },
            { replaceState: () => {} },
            before.session,
        );
        const after = setup(service, { signInReturn: signInReturn ?? undefined, session: before.session });
        await vi.waitFor(() => expect(after.texts()).toEqual(['Saved in your account']));
        expect(service.routes).toHaveLength(1);
        expect(after.store.getState().tracks).toHaveLength(1);
    });

    test('with Google: a track that the autosave lost comes from the marker', async () => {
        const service = fakeAccount({ email: EMAIL });
        const purpose = { kind: 'save' as const, nktk: '', asNew: false };
        const first = setup(service, { tracks: [OTHER] });
        purpose.nktk = routeString(first.track);
        const app = setup(service, { signInReturn: { error: null, purpose } });
        await vi.waitFor(() => expect(service.routes).toHaveLength(1));
        expect(
            app.store
                .getState()
                .tracks.map(({ name }) => name)
                .toSorted(),
        ).toEqual(['Gergeti', 'Juta']);
    });

    test('a failure of Google opens the window with a text', async () => {
        const app = setup(fakeAccount(), { signInReturn: { error: 'access_denied', purpose: { kind: 'list' } } });
        await vi.waitFor(() => expect(app.state().dialog).toMatchObject({ kind: 'sign-in', error: 'GOOGLE_FAILED' }));
    });

    test('a closed account has its own message, by a code and by Google', async () => {
        const service = fakeAccount();
        service.closed.add(EMAIL);
        const app = setup(service);
        app.account.openSignIn({ kind: 'list' });
        expect(await app.account.signIn(EMAIL, FAKE_CODE)).toBe('ACCOUNT_CLOSED');
        expect(app.state().dialog).toEqual({ kind: 'closed' });
        const google = setup(service, { signInReturn: { error: 'ACCOUNT_CLOSED', purpose: null } });
        await vi.waitFor(() => expect(google.state().dialog).toEqual({ kind: 'closed' }));
    });

    test('a link with ACCOUNT_CLOSED does not sign a person out', async () => {
        const app = setup(fakeAccount({ email: EMAIL }), {
            signedIn: true,
            signInReturn: { error: 'ACCOUNT_CLOSED', purpose: null },
        });
        await vi.waitFor(() => expect(app.state().status).toBe('in'));
        expect(app.state().dialog).toBeNull();
    });

    test('no network at the start: no error, and the tracks look saved', async () => {
        const service = fakeAccount({ email: EMAIL });
        service.failures.set('GET /auth/get-session', 'offline');
        const app = setup(service, { signedIn: true });
        await vi.waitFor(() => expect(service.requests).toHaveLength(1));
        expect(app.state()).toMatchObject({ status: 'unknown', dialog: null });
        expect(app.notices).toEqual([]);
    });
});

describe('a save', () => {
    test('changes go to the same route without one more notice', async () => {
        const app = await signedIn();
        await app.account.save(app.track.id);
        app.store.getState().updateTrack(app.track.id, { segments: OTHER.segments.map((s) => [...s, s[0]]) });
        expect(hasUnsavedChanges(app.current())).toBe(true);
        await app.account.save(app.track.id);
        expect(hasUnsavedChanges(app.current())).toBe(false);
        expect(app.state().routes).toHaveLength(1);
        expect(app.texts()).toEqual(['Saved in your account']);
    });

    test('Undo of an edit: the track is saved again without a request', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        await app.account.save(app.track.id);
        const { segments } = app.current();
        const requests = service.requests.length;
        app.store.getState().updateTrack(app.track.id, { segments: segments.map((s) => [...s, s[0]]) });
        expect(hasUnsavedChanges(app.current())).toBe(true);
        app.store.getState().updateTrack(app.track.id, { segments });
        expect(hasUnsavedChanges(app.current())).toBe(false);
        expect(service.requests).toHaveLength(requests);
    });

    test('as new: the old route keeps its line, the track goes with the new one', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        await app.account.save(app.track.id);
        const old = { ...service.routes[0] };
        app.store.getState().updateTrack(app.track.id, { name: 'Gergeti 2' });
        await app.account.save(app.track.id, true);
        expect(service.routes.map(({ name }) => name)).toEqual(['Gergeti 2', 'Gergeti']);
        expect(service.routes[1]).toEqual(old);
        expect(app.current().saved?.id).toBe(service.routes[0].id);
    });

    test('Route was deleted on another device: the save makes a new route', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        await app.account.save(app.track.id);
        service.routes.length = 0;
        app.store.getState().updateTrack(app.track.id, { name: 'Again' });
        await app.account.save(app.track.id);
        expect(service.routes.map(({ name }) => name)).toEqual(['Again']);
        expect(app.current().saved?.id).toBe(service.routes[0].id);
    });

    test('Lost answer: the save fails, can repeat and does not make a second route', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        service.failures.set('POST /routes', 'offline');
        await app.account.save(app.track.id);
        expect(app.state().saves[app.track.id]).toMatchObject({ state: 'failed', code: 'OFFLINE' });
        service.failures.set('POST /routes', 'lost');
        await app.account.save(app.track.id);
        expect(service.routes).toHaveLength(1);
        service.failures.clear();
        await app.account.save(app.track.id);
        expect(service.routes).toHaveLength(1);
        expect(app.current().saved?.id).toBe(service.routes[0].id);
        expect(app.state().saves).toEqual({});
    });

    test('into a full account keeps the track and the reason', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        service.failures.set('POST /routes', { status: 409, code: 'STORAGE_FULL' });
        await app.account.save(app.track.id);
        expect(app.state().saves[app.track.id]).toMatchObject({ code: 'STORAGE_FULL' });
        expect(app.current().saved).toBeUndefined();
    });

    test('Session ended: the save opens the window and completes after the sign-in', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        service.signInAs(null);
        await app.account.save(app.track.id);
        expect(app.state()).toMatchObject({ status: 'out', dialog: { kind: 'sign-in' } });
        await app.account.signIn(EMAIL, FAKE_CODE);
        await vi.waitFor(() => expect(service.routes).toHaveLength(1));
    });
});

describe('the list', () => {
    const routes = () => {
        const [a, b] = [TRACK, OTHER].map((data) => ({ name: data.name, nktk: routeString(data) }));
        return fakeAccount({ email: EMAIL, routes: [a, b] });
    };

    test('a route opens once and has no unsaved changes, with the name of the list', async () => {
        const service = routes();
        const app = await signedIn(service, { tracks: [] as TrackData[] });
        // PATCH changes the name of the route only
        service.routes[1].name = 'Juta pass';
        const route = { ...service.routes[1] };
        await app.account.openRoute(route);
        await app.account.openRoute(route);
        const { tracks, selected } = app.store.getState();
        expect(tracks).toHaveLength(1);
        expect(tracks[0]).toMatchObject({ name: 'Juta pass', saved: { id: route.id } });
        expect(hasUnsavedChanges(tracks[0])).toBe(false);
        expect(selected?.trackId).toBe(tracks[0].id);
    }, 10_000);

    test('Open a route that is on the map: the unsaved changes stay', async () => {
        const service = routes();
        const app = await signedIn(service, { tracks: [] as TrackData[] });
        const route = { ...service.routes[1] };
        await app.account.openRoute(route);
        const { id } = app.store.getState().tracks[0];
        app.store.getState().updateTrack(id, { segments: OTHER.segments.map((s) => [...s, s[0]]) });
        app.store.getState().selectTrack(null);
        await app.account.openRoute(route);
        expect(app.store.getState().tracks).toHaveLength(1);
        expect(app.store.getState().selected?.trackId).toBe(id);
        expect(hasUnsavedChanges(app.current(id))).toBe(true);
    });

    test('a rename changes the track on the map without unsaved changes', async () => {
        const service = routes();
        const app = await signedIn(service, { tracks: [] as TrackData[] });
        const route = app.state().routes?.[0];
        if (!route) {
            throw new Error('no route');
        }
        await app.account.openRoute(route);
        expect(await app.account.renameRoute(route, 'Sameba')).toBeNull();
        const [track] = app.store.getState().tracks;
        expect(track.name).toBe('Sameba');
        expect(hasUnsavedChanges(track)).toBe(false);
        expect(app.state().routes?.[0].name).toBe('Sameba');
        expect(readRouteString(service.routes[0].nktk)?.name).toBe('Gergeti');
    });

    test('Delete a route: the request goes when the notice expires; Undo brings the link back', async () => {
        const service = routes();
        const app = await signedIn(service, { tracks: [] as TrackData[] });
        const route = app.state().routes?.[0];
        if (!route) {
            throw new Error('no route');
        }
        await app.account.openRoute(route);
        app.account.deleteRoute(route);
        expect(app.state().routes?.map(({ name }) => name)).toEqual(['Juta']);
        expect(app.store.getState().tracks[0].saved).toBeUndefined();
        app.notices.at(-1)?.action?.run();
        expect(app.state().routes?.map(({ name }) => name)).toEqual(['Gergeti', 'Juta']);
        expect(app.store.getState().tracks[0].saved?.id).toBe(route.id);
        expect(service.requests.filter((line) => line.startsWith('DELETE'))).toEqual([]);

        app.account.deleteRoute(route);
        app.notices.at(-1)?.action?.expired?.();
        await vi.waitFor(() => expect(service.routes.map(({ name }) => name)).toEqual(['Juta']));
        expect(app.store.getState().tracks).toHaveLength(1);
    });

    test('a page that closes sends the deletion', async () => {
        const service = routes();
        const app = await signedIn(service);
        const route = app.state().routes?.[0];
        if (!route) {
            throw new Error('no route');
        }
        app.account.deleteRoute(route);
        page.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false }));
        expect(service.requests.at(-1)).toBe(`DELETE /routes/${route.id}`);
    });

    test('a list that does not load has an error and loads again', async () => {
        const service = routes();
        service.failures.set('GET /routes', 'offline');
        const app = setup(service, { signedIn: true });
        await vi.waitFor(() => expect(app.state().listError).toBe('OFFLINE'));
        service.failures.clear();
        await app.account.reloadList();
        expect(app.state()).toMatchObject({ listError: null, routes: { length: 2 } });
    });
});

describe('the end of a sign-in', () => {
    test('a sign-out keeps the tracks and their links, and shows them as before a sign-in', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        await app.account.save(app.track.id);
        await app.account.signOut();
        expect(app.state()).toMatchObject({ status: 'out', email: null, routes: null });
        expect(isInAccount(app.current(), app.state())).toBe(false);
        expect(app.current().saved).toBeDefined();
        expect(app.storage.getItem('nakarte-web:account')).toBeNull();
        expect(app.texts().at(-1)).toBe('Signed out');
    });

    test('without a connection the person stays signed in', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        service.failures.set('POST /auth/sign-out', 'offline');
        await app.account.signOut();
        expect(app.state().status).toBe('in');
    });

    test('closing an account in an old session asks to sign in again and returns to the confirmation', async () => {
        const service = fakeAccount({ email: EMAIL });
        const app = await signedIn(service);
        app.account.openCloseDialog();
        service.failures.set('POST /auth/close-account', { status: 403, code: 'SESSION_NOT_FRESH' });
        expect(await app.account.closeAccount()).toBe('SESSION_NOT_FRESH');
        service.failures.clear();
        app.account.openSignIn({ kind: 'close' });
        await app.account.signIn(EMAIL, FAKE_CODE);
        expect(app.state().dialog).toEqual({ kind: 'close' });
        expect(await app.account.closeAccount()).toBeNull();
        expect(app.state()).toMatchObject({ status: 'out', dialog: null });
        expect(app.store.getState().tracks).toHaveLength(1);
        expect(await app.account.signIn(EMAIL, FAKE_CODE)).toBe('ACCOUNT_CLOSED');
    });
});
