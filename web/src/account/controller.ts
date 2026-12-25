import { createStore, type StoreApi } from 'zustand/vanilla';
import { routeStats } from '@/routing/line';
import type { AppStore } from '@/state/store';
import { type NoticeAction, type Notify, trackBounds } from '@/tracks/actions';
import { keptTracks, type SavedLink, type Track } from '@/tracks/model';
import { ShareError, shareBody } from '@/tracks/share';
import {
    type AccountApi,
    AccountError,
    type AccountErrorCode,
    errorCode,
    MAX_NKTK_LENGTH,
    type SavedRoute,
} from './api';
import { clearMarker, type ReturnPurpose, returnUrl, type SignInReturn, writeMarker } from './return';
import { isRouting, readRouteString, routeBody, routeName, routeString, withName } from './saved-route';

// The sign-in and the routes of the account without React (design add-saved-routes-interface). The app works without
// all of this: nothing here runs before a press in a browser that never signed in.

// This browser had a sign-in. Without the key the app sends no request to the account service. There is no email in
// it: the storage outlives a sign-out by another device
const HINT_KEY = 'nakarte-web:account';
// the service of the heights must not hold a save for long: a route without the ascent is a good route
const ASCENT_WAIT_MS = 2000;

export type Purpose = { kind: 'save'; trackId: string; asNew: boolean } | { kind: 'list' } | { kind: 'close' };

export type AccountDialog =
    | { kind: 'sign-in'; purpose: Purpose; error: SignInError | null }
    | { kind: 'close' }
    | { kind: 'closed' };

export type SignInError = AccountErrorCode | 'GOOGLE_FAILED';

export type SaveState = { state: 'saving' } | { state: 'failed'; code: AccountErrorCode; asNew: boolean };

export interface AccountState {
    // unknown: the browser had a sign-in, but the service did not answer yet
    status: 'out' | 'unknown' | 'in';
    email: string | null;
    // null: the list is not loaded
    routes: readonly SavedRoute[] | null;
    listError: AccountErrorCode | null;
    // the saves that run or failed, by the track id
    saves: Readonly<Record<string, SaveState>>;
    dialog: AccountDialog | null;
    // the page goes to Google
    leaving: boolean;
    // the route that loads for the map
    opening: string | null;
}

export interface AccountDeps {
    store: AppStore;
    api: AccountApi;
    notify: Notify;
    location: () => { hash: string };
    // goes to the Google page in this tab
    openPage: (url: string) => void;
    storage: Storage | null;
    session: Storage | null;
    // the ascent of a track without the numbers of the router; the result is shared with the card
    stats: (segments: Track['segments']) => Promise<{ ascent: number } | null>;
    copyLinkOf: (body: Promise<string>) => Promise<void>;
}

interface Deletion {
    route: SavedRoute;
    links: { trackId: string; link: SavedLink }[];
}

const SIGNED_OUT = { status: 'out', email: null, routes: null, listError: null, opening: null } as const;

export type AccountStore = StoreApi<AccountState>;

// Is the track in the account that this browser uses now. A link to a route that the list does not have is from
// another account, or the route was deleted on another device
export function isInAccount(track: Track, { status, routes }: Pick<AccountState, 'status' | 'routes'>): boolean {
    const { saved } = track;
    return saved !== undefined && status !== 'out' && (routes === null || routes.some(({ id }) => id === saved.id));
}

export function createAccount(deps: AccountDeps) {
    const { store, api, notify, storage, session } = deps;
    const account: AccountStore = createStore<AccountState>()(() => ({
        ...SIGNED_OUT,
        saves: {},
        dialog: null,
        leaving: false,
    }));
    const state = () => account.getState();
    const set = (patch: Partial<AccountState>) => account.setState(patch);
    const findTrack = (id: string) => keptTracks(store.getState().tracks).find((track) => track.id === id);

    let started = false;
    // an answer for the previous session must not change the state of the current one
    let epoch = 0;
    let listRun = 0;
    let listLoading = false;
    // new routes whose answer was lost, by the track id: the service can have them (see adoptLost)
    const lostStrings = new Map<string, string>();
    // «Delete from account» waits for the end of its notice
    const deletions = new Map<string, Deletion>();
    // the DELETE runs: a list that loads at this time can still have the route
    const deleting = new Set<string>();

    function setHint(on: boolean) {
        try {
            if (on) {
                storage?.setItem(HINT_KEY, '1');
            } else {
                storage?.removeItem(HINT_KEY);
            }
        } catch {
            // no storage: the next start of the app looks as before a sign-in
        }
    }

    function hasHint(): boolean {
        try {
            return storage?.getItem(HINT_KEY) === '1';
        } catch {
            return false;
        }
    }

    function setSave(trackId: string, value: SaveState | null) {
        const { [trackId]: _old, ...rest } = state().saves;
        set({ saves: value ? { ...rest, [trackId]: value } : rest });
    }

    function signedOut() {
        epoch += 1;
        listLoading = false;
        setHint(false);
        set({ ...SIGNED_OUT, saves: {} });
        if (store.getState().tracksPanel === 'saved') {
            store.getState().setTracksPanel('tracks');
        }
    }

    function openSignIn(purpose: Purpose, error: SignInError | null = null) {
        set({ dialog: { kind: 'sign-in', purpose, error }, leaving: false });
    }

    // the service has no session any more: the state is as after a sign-out. True when the error is about it
    function sessionLost(error: unknown): boolean {
        if (errorCode(error) !== 'NOT_SIGNED_IN') {
            return false;
        }
        signedOut();
        return true;
    }

    async function loadRoutes() {
        listRun += 1;
        const [run, started] = [listRun, epoch];
        const current = () => run === listRun && started === epoch;
        listLoading = true;
        set({ listError: null });
        try {
            const routes = await api.list();
            if (current()) {
                set({ routes: routes.filter(({ id }) => !deletions.has(id) && !deleting.has(id)) });
            }
        } catch (error) {
            if (current() && !sessionLost(error)) {
                set({ listError: errorCode(error) });
            }
        } finally {
            if (current()) {
                listLoading = false;
            }
        }
    }

    function changeRoutes(change: (routes: readonly SavedRoute[]) => readonly SavedRoute[]) {
        const { routes } = state();
        if (routes) {
            set({ routes: change(routes) });
        }
        // the answer on its way does not know about this change
        if (listLoading) {
            void loadRoutes();
        }
    }

    // The session of the browser: true, false or null for no answer
    async function checkSession(): Promise<boolean | null> {
        const asked = epoch;
        let email: string | null;
        try {
            email = await api.session();
        } catch {
            return null;
        }
        if (asked !== epoch) {
            return state().status === 'in';
        }
        if (email === null) {
            signedOut();
            return false;
        }
        signedIn(email);
        return true;
    }

    function signedIn(email: string) {
        epoch += 1;
        setHint(true);
        set({ ...SIGNED_OUT, status: 'in', email });
        void loadRoutes();
    }

    function run(purpose: Purpose) {
        if (purpose.kind === 'save') {
            void save(purpose.trackId, purpose.asNew);
            return;
        }
        if (purpose.kind === 'close') {
            set({ dialog: { kind: 'close' } });
            return;
        }
        store.getState().setTracksPanel('tracks');
    }

    function routed(trackId: string): Promise<Track | undefined> {
        return new Promise((resolve) => {
            const ready = () => {
                const track = findTrack(trackId);
                if (track && isRouting(track)) {
                    return false;
                }
                resolve(track);
                return true;
            };
            if (ready()) {
                return;
            }
            const stop = store.subscribe(() => {
                if (ready()) {
                    stop();
                }
            });
        });
    }

    async function ascentOf(track: Track): Promise<number | null> {
        const known = routeStats(track.segments, track.routes);
        if (known) {
            return known.ascent;
        }
        const wait = new Promise<null>((resolve) => setTimeout(() => resolve(null), ASCENT_WAIT_MS));
        const stats = deps.stats(track.segments).catch(() => null);
        return (await Promise.race([stats, wait]))?.ascent ?? null;
    }

    // The service saved the route, and the answer did not come: a second POST makes a copy. The service has no key for
    // a repeated request, so the retry looks for the same string in the account first
    async function adoptLost(trackId: string): Promise<SavedLink | null> {
        const nktk = lostStrings.get(trackId);
        if (nktk === undefined) {
            return null;
        }
        const linked = new Set(store.getState().tracks.map((track) => track.saved?.id));
        const name = routeName(readRouteString(nktk)?.name ?? '');
        for (const route of await api.list()) {
            if (route.name === name && !linked.has(route.id) && (await api.open(route.id)).nktk === nktk) {
                return { id: route.id, nktk };
            }
        }
        lostStrings.delete(trackId);
        return null;
    }

    async function send(track: Track, asNew: boolean): Promise<SavedRoute> {
        const body = routeBody(track, await ascentOf(track));
        if (body.nktk.length > MAX_NKTK_LENGTH) {
            throw new AccountError('ROUTE_TOO_LARGE');
        }
        const adopted = await adoptLost(track.id);
        const link = adopted ?? (asNew || !isInAccount(track, state()) ? null : track.saved);
        if (link) {
            try {
                const route = await api.replace(link.id, body);
                lostStrings.delete(track.id);
                return route;
            } catch (error) {
                if (errorCode(error) !== 'ROUTE_NOT_FOUND') {
                    throw error;
                }
            }
        }
        try {
            const route = await api.create(body);
            lostStrings.delete(track.id);
            return route;
        } catch (error) {
            if (errorCode(error) === 'OFFLINE') {
                lostStrings.set(track.id, body.nktk);
            }
            throw error;
        }
    }

    async function save(trackId: string, asNew = false): Promise<void> {
        if (state().status === 'out') {
            openSignIn({ kind: 'save', trackId, asNew });
            return;
        }
        if (state().saves[trackId]?.state === 'saving') {
            return;
        }
        setSave(trackId, { state: 'saving' });
        const asked = epoch;
        try {
            const track = await routed(trackId);
            if (!track) {
                setSave(trackId, null);
                return;
            }
            // an edit during the request is an unsaved change after it
            const nktk = routeString(track);
            // the row «Unsaved changes» goes away, and this is enough: a notice is for a route that is new in the list
            const update = !asNew && isInAccount(track, state());
            const route = await send(track, asNew);
            if (asked !== epoch) {
                return;
            }
            store.getState().updateTrack(trackId, { saved: { id: route.id, nktk } });
            changeRoutes((routes) => [route, ...routes.filter(({ id }) => id !== route.id)]);
            setSave(trackId, null);
            if (!update) {
                notify('Saved in your account', 'success');
            }
        } catch (error) {
            if (asked !== epoch) {
                return;
            }
            if (sessionLost(error)) {
                openSignIn({ kind: 'save', trackId, asNew });
                return;
            }
            setSave(trackId, { state: 'failed', code: errorCode(error), asNew });
        }
    }

    // A sign-in in the browser changed on the server only: the same track can wait in the autosave or not (a quota, a
    // private window), so the marker has the string of the track
    function returnedTrack(nktk: string): Track | null {
        const tracks = keptTracks(store.getState().tracks);
        const found = tracks.findLast((track) => routeString(track) === nktk);
        if (found) {
            return found;
        }
        const data = readRouteString(nktk);
        return data && store.getState().addTracks([data])[0];
    }

    function returnedPurpose(purpose: ReturnPurpose): Purpose {
        if (purpose.kind !== 'save') {
            return purpose;
        }
        const track = returnedTrack(purpose.nktk);
        if (!track) {
            return { kind: 'list' };
        }
        if (!track.visible) {
            store.getState().updateTrack(track.id, { visible: true });
        }
        store.getState().selectTrack(track.id);
        return { kind: 'save', trackId: track.id, asNew: purpose.asNew };
    }

    async function begin(signInReturn: SignInReturn | null, restored: Promise<void>) {
        if (!signInReturn && !hasHint()) {
            return;
        }
        if (hasHint()) {
            set({ status: 'unknown' });
        }
        await restored;
        const purpose = signInReturn?.purpose ? returnedPurpose(signInReturn.purpose) : null;
        const error = signInReturn?.error ?? null;
        if (error === 'ACCOUNT_CLOSED') {
            // the same code in a link from somebody: a person with a session has an open account
            if (!hasHint() || !(await checkSession())) {
                set({ dialog: { kind: 'closed' } });
            }
            return;
        }
        if (error !== null) {
            // anyone can make a link with ?error=…: without a sign-in from this tab it says nothing
            if (purpose) {
                openSignIn(purpose, 'GOOGLE_FAILED');
            }
            if (!hasHint()) {
                return;
            }
        }
        const answer = await checkSession();
        if (!purpose || error !== null) {
            return;
        }
        if (answer) {
            run(purpose);
        } else if (answer === null) {
            openSignIn(purpose, 'OFFLINE');
        }
    }

    function restoreLinks({ links }: Deletion) {
        for (const { trackId, link } of links) {
            if (findTrack(trackId) && !findTrack(trackId)?.saved) {
                store.getState().updateTrack(trackId, { saved: link });
            }
        }
    }

    function putBack(deletion: Deletion, before: string | null) {
        restoreLinks(deletion);
        changeRoutes((routes) => {
            const index = routes.findIndex(({ id }) => id === before);
            return routes.toSpliced(index < 0 ? routes.length : index, 0, deletion.route);
        });
    }

    async function commitDeletion(id: string, leaving = false) {
        const deletion = deletions.get(id);
        if (!deletion) {
            return;
        }
        deletions.delete(id);
        deleting.add(id);
        const asked = epoch;
        try {
            await api.remove(id, leaving);
        } catch (error) {
            if (asked !== epoch || errorCode(error) === 'ROUTE_NOT_FOUND' || sessionLost(error)) {
                return;
            }
            deleting.delete(id);
            putBack(deletion, state().routes?.[0]?.id ?? null);
            notify(
                errorCode(error) === 'OFFLINE' ? 'Not deleted, no connection' : 'Not deleted, try again later',
                'error',
            );
        } finally {
            deleting.delete(id);
        }
    }

    const commitDeletions = (leaving = false) =>
        Promise.all([...deletions.keys()].map((id) => commitDeletion(id, leaving)));

    function show(track: Track) {
        const app = store.getState();
        if (!track.visible) {
            app.updateTrack(track.id, { visible: true });
        }
        app.selectTrack(track.id);
        const bounds = trackBounds([track]);
        if (bounds) {
            app.requestBounds(bounds);
        }
    }

    return {
        store: account,

        // Once for a page load; the cleanup is for the listeners only
        start: (signInReturn: SignInReturn | null, restored: Promise<void>) => {
            if (!started) {
                started = true;
                void begin(signInReturn, restored);
            }
            const onPageHide = (event: PageTransitionEvent) => {
                // a page in the back/forward cache keeps its notices, and «Undo» works after the return
                if (!event.persisted) {
                    void commitDeletions(true);
                }
            };
            const onPageShow = (event: PageTransitionEvent) => {
                if (event.persisted) {
                    // «Back» from the Google page
                    clearMarker(session);
                    set({ leaving: false });
                }
            };
            window.addEventListener('pagehide', onPageHide);
            window.addEventListener('pageshow', onPageShow);
            return () => {
                window.removeEventListener('pagehide', onPageHide);
                window.removeEventListener('pageshow', onPageShow);
            };
        },

        openSignIn: (purpose: Purpose) => openSignIn(purpose),
        closeDialog: () => set({ dialog: null, leaving: false }),
        openCloseDialog: () => set({ dialog: { kind: 'close' } }),

        // the results are for the window that is open: null is a success
        sendCode: async (email: string): Promise<AccountErrorCode | null> => {
            try {
                await api.sendCode(email);
                return null;
            } catch (error) {
                return errorCode(error);
            }
        },

        signIn: async (email: string, code: string): Promise<AccountErrorCode | null> => {
            const { dialog } = state();
            try {
                const address = await api.signIn(email, code);
                clearMarker(session);
                signedIn(address);
            } catch (error) {
                if (errorCode(error) === 'ACCOUNT_CLOSED') {
                    set({ dialog: { kind: 'closed' } });
                }
                return errorCode(error);
            }
            set({ dialog: null });
            if (dialog?.kind === 'sign-in') {
                run(dialog.purpose);
            }
            return null;
        },

        signInWithGoogle: async (): Promise<AccountErrorCode | null> => {
            const { dialog } = state();
            if (dialog?.kind !== 'sign-in') {
                return null;
            }
            const { purpose } = dialog;
            set({ leaving: true });
            try {
                const url = await api.googleUrl(returnUrl);
                // the window was closed while the address loaded
                if (state().dialog !== dialog) {
                    return null;
                }
                const track = purpose.kind === 'save' ? findTrack(purpose.trackId) : undefined;
                let kept: ReturnPurpose = { kind: 'list' };
                if (purpose.kind === 'save' && track) {
                    kept = { kind: 'save', nktk: routeString(track), asNew: purpose.asNew };
                } else if (purpose.kind === 'close') {
                    kept = purpose;
                }
                writeMarker(session, deps.location().hash, kept);
                deps.openPage(url);
                return null;
            } catch (error) {
                set({ leaving: false });
                return errorCode(error);
            }
        },

        signOut: async () => {
            await commitDeletions();
            try {
                await api.signOut();
            } catch (error) {
                if (errorCode(error) !== 'NOT_SIGNED_IN') {
                    notify('Not signed out, try again', 'error');
                    return;
                }
            }
            signedOut();
            notify('Signed out');
        },

        closeAccount: async (): Promise<AccountErrorCode | null> => {
            await commitDeletions();
            try {
                await api.closeAccount();
            } catch (error) {
                if (sessionLost(error)) {
                    openSignIn({ kind: 'close' });
                }
                return errorCode(error);
            }
            signedOut();
            set({ dialog: null });
            notify('Account closed');
            return null;
        },

        save,

        openList: () => {
            if (state().status === 'out') {
                openSignIn({ kind: 'list' });
                return;
            }
            store.getState().setTracksPanel('saved');
            void (state().status === 'in' ? loadRoutes() : checkAgain());
        },
        reloadList: () => (state().status === 'in' ? loadRoutes() : checkAgain()),

        openRoute: async (route: SavedRoute) => {
            const linked = () => keptTracks(store.getState().tracks).find((track) => track.saved?.id === route.id);
            const existing = linked();
            if (existing) {
                show(existing);
                return;
            }
            if (state().opening) {
                return;
            }
            set({ opening: route.id });
            const asked = epoch;
            try {
                const answer = await api.open(route.id);
                const data = readRouteString(answer.nktk, answer.route.name);
                if (asked !== epoch) {
                    return;
                }
                if (!data) {
                    notify('This route does not open', 'error');
                    return;
                }
                const link = { id: route.id, nktk: routeString(data) };
                show(store.getState().addTracks([{ ...data, saved: link }])[0]);
            } catch (error) {
                failed(error, 'Route not loaded');
            } finally {
                if (asked === epoch) {
                    set({ opening: null });
                }
            }
        },

        renameRoute: async (route: SavedRoute, name: string): Promise<AccountErrorCode | null> => {
            try {
                const answer = await api.rename(route.id, routeName(name));
                changeRoutes((routes) => routes.map((item) => (item.id === route.id ? answer : item)));
                for (const track of keptTracks(store.getState().tracks)) {
                    if (track.saved?.id === route.id) {
                        const saved = { id: route.id, nktk: withName(track.saved.nktk, answer.name) };
                        store.getState().updateTrack(track.id, { name: answer.name, saved });
                    }
                }
                return null;
            } catch (error) {
                if (!sessionLost(error) && errorCode(error) === 'ROUTE_NOT_FOUND') {
                    void loadRoutes();
                }
                return errorCode(error);
            }
        },

        copyRouteLink: (route: SavedRoute) => {
            const body = api.open(route.id).then(
                ({ route: { name }, nktk }) => {
                    const data = readRouteString(nktk, name);
                    if (!data) {
                        throw new ShareError('this route does not open');
                    }
                    return shareBody([{ ...data, id: route.id, color: data.color ?? 0, visible: true } as Track], true);
                },
                (error) => {
                    sessionLost(error);
                    throw new ShareError(errorCode(error) === 'OFFLINE' ? 'no connection' : 'the route did not load');
                },
            );
            return deps.copyLinkOf(body);
        },

        deleteRoute: (route: SavedRoute) => {
            const { routes } = state();
            const next = routes?.[routes.findIndex(({ id }) => id === route.id) + 1]?.id ?? null;
            const links = store.getState().tracks.flatMap(({ id, saved }) => {
                return saved?.id === route.id ? [{ trackId: id, link: saved }] : [];
            });
            const deletion: Deletion = { route, links };
            deletions.set(route.id, deletion);
            changeRoutes((list) => list.filter(({ id }) => id !== route.id));
            for (const { trackId } of links) {
                store.getState().updateTrack(trackId, { saved: undefined });
            }
            const undo: NoticeAction = {
                label: 'Undo',
                run: () => {
                    // a sign-out sends the deletion before the notice ends
                    if (deletions.delete(route.id)) {
                        putBack(deletion, next);
                    }
                },
                expired: () => void commitDeletion(route.id),
            };
            notify('Deleted from account', undefined, undo);
        },
    };

    async function checkAgain() {
        set({ listError: null });
        if ((await checkSession()) === null) {
            set({ listError: 'OFFLINE' });
        }
    }

    function failed(error: unknown, text: string) {
        if (sessionLost(error)) {
            openSignIn({ kind: 'list' });
            return;
        }
        if (errorCode(error) === 'ROUTE_NOT_FOUND') {
            void loadRoutes();
        }
        notify(errorCode(error) === 'OFFLINE' ? `${text}, no connection` : `${text}, try again later`, 'error');
    }
}

export type Account = ReturnType<typeof createAccount>;
