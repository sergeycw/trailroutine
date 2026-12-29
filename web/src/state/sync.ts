import type { LayerDef } from '@/layers/catalog';
import { DATE_PARAM, parseDateParam } from '@/layers/dated';
import { formatLayersParam, parseLayersParam } from '@/layers/selection';
import { loadSettings, saveSettings } from '@/layers/settings';
import { loadActivity } from '@/routing/activity';
import { loadHikingOptions } from '@/routing/options';
import { formatPlacemark, PLACEMARK_PARAM, type Placemark, parsePlacemark } from '@/search/placemark';
import {
    formatStreetView,
    LEGACY_STREET_VIEW_PARAM,
    parseStreetView,
    STREET_VIEW_PARAM,
    type StreetViewHash,
} from '@/streetview/hash';
import { isTrackParam, type TrackParam } from '@/tracks/links';
import { shortLinkKey } from '@/tracks/short-link';
import { formatHash, formatView, parseHash, parseView, type View, withParam } from './hash';
import { type AppState, type AppStore, createAppStore, savedSelection } from './store';

// The store connection to the address and localStorage (design add-web-map-layers, «Адрес»). At start: address →
// localStorage → defaults. Then the store writes m= and the panorama to n2= (at most once in 300 ms: moveend and the
// view direction come in series), and l=, r= of the search placemark and the Street View mode in n2= (immediately)
// through history.replaceState: it does not send hashchange, so there is no loop; hashchange (the user edits the
// address) moves the map and switches the layers. Track parameters (nktk, nktl, nktu, nktp, nktj) are read at start and
// on hashchange and removed from the address, as bindHashStateReadOnly of the old client does; App loads them (design
// add-web-tracks, «Стор»). During the request of a link they are back in the address: a reload must not lose the link
// (design card-for-own-routes).

export interface AddressWindow {
    location: { hash: string; pathname: string; search: string };
    history: { readonly state?: unknown; replaceState(data: unknown, unused: string, url: string): void };
    addEventListener(type: 'hashchange', listener: () => void): void;
    removeEventListener(type: 'hashchange', listener: () => void): void;
}

export interface StartOptions {
    catalog: readonly LayerDef[];
    corsProxyUrl: string;
    defaultView: View;
    hash: string;
    storage: Storage | null;
}

export function startAppStore({ catalog, corsProxyUrl, defaultView, hash, storage }: StartOptions): AppStore {
    const params = parseHash(hash);
    const settings = loadSettings(storage, catalog);
    const store = createAppStore({
        catalog,
        corsProxyUrl,
        settings,
        // the last selection only if the address does not give a valid l= (below)
        selection: settings.selection ?? { base: '', overlays: [] },
        view: parseView(params.get('m')) ?? defaultView,
        imageryDate: parseDateParam(params.get(DATE_PARAM)),
        routingActivity: loadActivity(storage),
        hikingOptions: loadHikingOptions(storage),
        placemark: parsePlacemark(params.get(PLACEMARK_PARAM)),
        streetView: parseStreetView(params.get(STREET_VIEW_PARAM), params.get(LEGACY_STREET_VIEW_PARAM)),
    });
    const parsed = parseLayersParam(params.get('l'), new Map(catalog.map((layer) => [layer.code, layer])));
    // An l= that matches the saved selection is our own address from the last visit (the app always writes l=), not a
    // link: it does not add layers to the list and does not overwrite the column memory. Otherwise a reload would bring
    // back a check mark that the user cleared for a layer on the map, and the group memory would change to the last
    // layer in the l= order (design quick-layer-menus, design custom-bases-in-list)
    const { selection, layers } = store.getState();
    const own =
        settings.selection !== null && params.get('l')?.join('/') === formatLayersParam(selection, layers).join('/');
    if (parsed && !own) {
        store.getState().applyLayersParam(parsed);
    }
    return store;
}

const VIEW_DEBOUNCE_MS = 300;

const streetViewParam = (state: StreetViewHash) => formatStreetView(state)?.join('/') ?? null;

// placemarks are compared by their form in the address: the same placemark from the address is not created again
function samePlacemark(a: Placemark | null, b: Placemark | null): boolean {
    return (a && formatPlacemark(a).join('/')) === (b && formatPlacemark(b).join('/'));
}

export type TrackParams = [key: TrackParam, values: string[]][];

// fitView: at start, the address had no valid m=: the map shows the loaded tracks in full
// hold: puts the parameters back into the address for the time of a request, so a reload before the answer does not lose
// the link; the function that it returns removes them again, before the tracks open
export type TrackParamsHandler = (params: TrackParams, fitView: boolean, hold: () => () => void) => void;

// Only the track parameters of the address
const trackSource = (hash: string) => formatHash(new Map([...parseHash(hash)].filter(([key]) => isTrackParam(key))));

// l= has the user selection, not the fallback basemap (design add-outdoor-basemap): a reload tries the selected basemap
// again (by default OpenFreeMap Outdoor), and a link from the address bar gives the selection, not a temporary
// replacement
const layersParam = (state: AppState) => formatLayersParam(savedSelection(state), state.layers);

// The part of the address after `#` for this state of the map; the parameters that the app does not know stay
export function mapHash(state: AppState, current: string): string {
    // d= only while the basemap is dated imagery (design add-dated-imagery): for other basemaps a date means nothing
    const dated = state.layers.get(savedSelection(state).base)?.dated && state.imageryDate;
    let params = parseHash(current);
    params = withParam(params, 'm', formatView(state.view));
    params = withParam(params, 'l', layersParam(state));
    params = withParam(params, DATE_PARAM, dated ? [dated] : null);
    params = withParam(params, PLACEMARK_PARAM, state.placemark ? formatPlacemark(state.placemark) : null);
    // the old n= is replaced with n2= after the read (hashStateUpgrader of the old client)
    params = withParam(params, LEGACY_STREET_VIEW_PARAM, null);
    params = withParam(params, STREET_VIEW_PARAM, formatStreetView(state.streetView));
    return formatHash(params);
}

export function bindAppStore(
    store: AppStore,
    win: AddressWindow,
    storage: Storage | null,
    onTrackParams: TrackParamsHandler = () => {},
): () => void {
    let viewTimer: ReturnType<typeof setTimeout> | undefined;
    // the track parameters whose request goes on, and the address of the map without them
    let held: { source: string; fitView: boolean; map: string } | null = null;

    // the state of the history entry belongs to route-page/address.ts
    function replaceHash(hash: string) {
        const url = `${win.location.pathname}${win.location.search}#${hash}`;
        win.history.replaceState(win.history.state ?? null, '', url);
    }

    // track parameters from the address, and out of it (a request puts them back, see hold); empty ones (`nktk` without `=`) are removed too
    function takeTrackParams(): TrackParams {
        let params = parseHash(win.location.hash);
        const found: TrackParams = [];
        let removed = false;
        for (const [key, values] of params) {
            if (isTrackParam(key)) {
                params = withParam(params, key, null);
                removed = true;
                if (values.length) {
                    found.push([key, [...values]]);
                }
            }
        }
        if (removed) {
            replaceHash(formatHash(params));
        }
        return found;
    }

    function hold(source: string, fitView: boolean): () => void {
        if (shortLinkKey(win.location.pathname) !== null) {
            return () => {};
        }
        const mine = { source, fitView, map: win.location.hash };
        held = mine;
        writeAddress();
        return () => {
            if (held !== mine) {
                return;
            }
            held = null;
            // the page of another route can have the address now, with the parameters of its own link
            if (trackSource(win.location.hash) === source) {
                replaceHash(mapHash(store.getState(), mine.map));
            }
        };
    }

    function addressHash(): string {
        if (!held) {
            return mapHash(store.getState(), win.location.hash);
        }
        held.map = `#${mapHash(store.getState(), held.map)}`;
        // m= next to a link without a view would stop the fit of the map after a reload
        const params = parseHash(held.map);
        return `${formatHash(held.fitView ? withParam(params, 'm', null) : params)}&${held.source}`;
    }

    function writeAddress() {
        clearTimeout(viewTimer);
        viewTimer = undefined;
        // the address of the page of a route has no map view, and the return to the map writes it
        // (route-page/address.ts)
        if (shortLinkKey(win.location.pathname) !== null) {
            return;
        }
        const hash = addressHash();
        if (hash !== win.location.hash.replace(/^#/u, '')) {
            replaceHash(hash);
        }
    }

    function openTrackParams(params: TrackParams, fitView: boolean) {
        if (params.length) {
            onTrackParams(params, fitView, () => hold(formatHash(new Map(params)), fitView));
        }
    }

    function persist() {
        const state = store.getState();
        saveSettings(storage, { ...state.settings, selection: savedSelection(state) });
    }

    function onHashChange() {
        // the address with the link that loads now (the user edited another part): do not load it two times
        const again = trackSource(win.location.hash) === held?.source ? held : null;
        const taken = takeTrackParams();
        const trackParams = again ? [] : taken;
        held = again;
        if (held) {
            held.map = win.location.hash;
        }
        const params = parseHash(win.location.hash);
        const state = store.getState();
        const view = parseView(params.get('m'));
        if (view && formatView(view).join('/') !== formatView(state.view).join('/')) {
            state.requestView(view);
        }
        const parsed = parseLayersParam(params.get('l'), new Map(state.catalog.map((layer) => [layer.code, layer])));
        if (parsed && params.get('l')?.join('/') !== layersParam(state).join('/')) {
            state.applyLayersParam(parsed);
        }
        // an address without d= keeps the current date: writeAddress below puts it back into the address
        const date = parseDateParam(params.get(DATE_PARAM));
        if (date && date !== state.imageryDate) {
            state.setImageryDate(date);
        }
        const placemark = parsePlacemark(params.get(PLACEMARK_PARAM));
        if (!samePlacemark(placemark, state.placemark)) {
            state.setPlacemark(placemark);
        }
        const streetView = parseStreetView(params.get(STREET_VIEW_PARAM), params.get(LEGACY_STREET_VIEW_PARAM));
        if (streetViewParam(streetView) !== streetViewParam(state.streetView)) {
            state.setStreetViewEnabled(streetView.enabled);
            if (streetView.pano) {
                state.requestPano(streetView.pano);
            } else {
                state.setPano(null);
            }
        }
        const fitView = parseView(params.get('m')) === null;
        // an address without m= or l= (or with invalid ones): put the current state back into it
        writeAddress();
        openTrackParams(trackParams, fitView);
    }

    const unsubscribe = store.subscribe((state, prev) => {
        if (
            state.selection !== prev.selection ||
            state.layers !== prev.layers ||
            state.basemapFallback !== prev.basemapFallback
        ) {
            writeAddress();
            persist();
        } else if (state.settings !== prev.settings) {
            persist();
        }
        const sv = state.streetView;
        const prevSv = prev.streetView;
        // placemark, mode, panorama open and close, a move on click: immediately
        if (
            state.imageryDate !== prev.imageryDate ||
            state.placemark !== prev.placemark ||
            sv.enabled !== prevSv.enabled ||
            (sv.pano === null) !== (prevSv.pano === null) ||
            sv.request !== prevSv.request
        ) {
            writeAddress();
        }
        // the panorama view direction changes in series, as the map view does: not more often than once in 300 ms
        if (sv.pano !== prevSv.pano && viewTimer === undefined) {
            viewTimer = setTimeout(writeAddress, VIEW_DEBOUNCE_MS);
        }
        if (state.view !== prev.view && viewTimer === undefined) {
            viewTimer = setTimeout(writeAddress, VIEW_DEBOUNCE_MS);
        }
    });
    win.addEventListener('hashchange', onHashChange);
    const fitView = parseView(parseHash(win.location.hash).get('m')) === null;
    const trackParams = takeTrackParams();
    // the old client writes m= and l= to the address immediately: so a link from the address bar is always complete
    writeAddress();
    persist();
    openTrackParams(trackParams, fitView);

    return () => {
        clearTimeout(viewTimer);
        unsubscribe();
        win.removeEventListener('hashchange', onHashChange);
    };
}
