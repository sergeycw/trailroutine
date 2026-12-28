import { parseHash, parseView } from '@/state/hash';
import type { AppState, AppStore } from '@/state/store';
import { mapHash } from '@/state/sync';
import { shortLinkKey } from '@/tracks/short-link';
import { isPageHidden, type ShownPage, shownPage } from './page';

// The address and the browser history of the page of a route (design route-page, «Address»). The page is one entry on
// top of the entry of the map: Back gives the map with its view, Forward gives the page. Only this module adds entries;
// state/sync.ts keeps the address of the map in the current one.

export interface PageWindow {
    location: { hash: string; pathname: string; search: string };
    history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'back'>;
    addEventListener(type: 'popstate', listener: () => void): void;
    removeEventListener(type: 'popstate', listener: () => void): void;
}

// The state of a history entry. It stays after a reload, but the ids of tracks do not: `load` is the load of the app
// that wrote it
interface Entry {
    // the track or the link key of the page; null: the map, open for an edit of the route of the page
    page: string | null;
    load: string;
    // the entry of the map is below: the way back is history.back()
    pushed: boolean;
}

export interface PageAddressDeps {
    store: AppStore;
    window: PageWindow;
    // the page of a link that is not on the map: a start on /r/<key> or a Forward after a reload
    openKey: (key: string) => void;
    openTrack: (trackId: string) => void;
    load?: string;
}

const pageId = (page: ShownPage) => ('track' in page ? page.track.id : page.key);
const pageKey = (page: ShownPage) => ('track' in page ? (page.track.link?.key ?? null) : page.key);

export function createPageAddress({
    store,
    window: win,
    openKey,
    openTrack,
    load = Math.random().toString(36).slice(2),
}: PageAddressDeps) {
    const startsOnPage = shortLinkKey(win.location.pathname) !== null;
    const home = startsOnPage ? '/' : win.location.pathname + win.location.search;
    // the parameters of the map that the app does not know come back with the map
    let lastMapHash = startsOnPage ? '' : win.location.hash;
    // the entry on the screen is the page: a popstate from it is a return to the map
    let onPage = startsOnPage;
    // history.back() is asynchronous: until its popstate, the current entry is still the page
    let goingBack = false;
    // the next page takes the entry of the map: a link without a view, whose map nobody saw
    let inPlace = false;

    function entry(): Entry | null {
        const state = win.history.state as Partial<Entry> | null;
        return typeof state?.load === 'string' ? (state as Entry) : null;
    }

    const mapUrl = (state: AppState) => `${home}#${mapHash(state, lastMapHash)}`;

    function sync() {
        if (goingBack) {
            return;
        }
        const state = store.getState();
        const page = shownPage(state);
        const current = entry();
        if (!page) {
            if (onPage) {
                leave(state, current);
            }
            return;
        }
        const id = pageId(page);
        const key = pageKey(page);
        if (!onPage && !(current?.load === load && current.page === null)) {
            lastMapHash = win.location.hash;
            onPage = true;
            // a route that is still in calculation has no address yet: the entry keeps the address of the map
            const url = key ? `/r/${key}` : mapUrl(state);
            if (inPlace) {
                win.history.replaceState({ page: id, load, pushed: false } satisfies Entry, '', url);
                return;
            }
            win.history.replaceState(null, '', mapUrl(state));
            win.history.pushState({ page: id, load, pushed: true } satisfies Entry, '', url);
            return;
        }
        const known = key === null || shortLinkKey(win.location.pathname) === key;
        if (onPage && known && current?.load === load && current.page === id) {
            return;
        }
        onPage = true;
        const url = key ? `/r/${key}` : win.location.pathname + win.location.search + win.location.hash;
        win.history.replaceState({ page: id, load, pushed: current?.pushed ?? false } satisfies Entry, '', url);
    }

    function leave(state: AppState, current: Entry | null) {
        if (state.routePage && isPageHidden(state)) {
            // the map for the edit takes the entry of the page, and the page takes it again after the edit
            onPage = false;
            const pushed = current?.pushed ?? false;
            win.history.replaceState({ page: null, load, pushed } satisfies Entry, '', mapUrl(state));
        } else if (current?.pushed) {
            goingBack = true;
            win.history.back();
        } else {
            onPage = false;
            win.history.replaceState(null, '', mapUrl(state));
        }
    }

    function onPopState() {
        const key = shortLinkKey(win.location.pathname);
        const current = entry();
        const mine = current?.load === load ? current.page : null;
        const wasOnPage = onPage;
        const wasClosed = goingBack;
        goingBack = false;
        if (key !== null || mine !== null) {
            onPage = true;
            if (mine !== null && store.getState().tracks.some((track) => track.id === mine)) {
                openTrack(mine);
            } else if (key !== null) {
                const page = shownPage(store.getState());
                // the user edited the part after `#` on the page: the same page
                if (!page || pageKey(page) !== key) {
                    openKey(key);
                }
            } else {
                // the track of a page without an address was deleted
                store.getState().closeRoutePage();
            }
            sync();
            return;
        }
        if (!wasOnPage) {
            return;
        }
        onPage = false;
        lastMapHash = win.location.hash;
        // another page can open while the way back of the last one goes on: then it takes the map from here
        if (!wasClosed || !store.getState().routePage) {
            store.getState().closeRoutePage();
            const view = parseView(parseHash(win.location.hash).get('m'));
            if (view) {
                store.getState().requestView(view);
            }
            // hashchange comes after popstate and reads the address: with the present layers in it, it changes nothing
            win.history.replaceState(win.history.state, '', mapUrl(store.getState()));
        }
        sync();
    }

    return {
        start() {
            win.addEventListener('popstate', onPopState);
            const unsubscribe = store.subscribe(sync);
            const key = shortLinkKey(win.location.pathname);
            if (key !== null && !shownPage(store.getState())) {
                openKey(key);
            }
            sync();
            return () => {
                win.removeEventListener('popstate', onPopState);
                unsubscribe();
            };
        },
        // opens a page as the start of the app on /r/<key> does: the way back shows the map with the route
        openInPlace(open: () => void) {
            inPlace = true;
            open();
            inPlace = false;
        },
        // the part of the map address after `#`, also while the page covers it
        mapHash: () => (onPage ? `#${mapHash(store.getState(), lastMapHash)}` : win.location.hash),
    };
}

export type PageAddress = ReturnType<typeof createPageAddress>;
