import type { MapRef } from '@vis.gl/react-maplibre';
import type { RequestTransformFunction } from 'maplibre-gl';
import { type Ref, useCallback, useEffect, useRef, useState } from 'react';
import { AccountDialogs } from '@/account/AccountDialogs';
import { createAccountApi } from '@/account/api';
import { AccountContext } from '@/account/context';
import { createAccount } from '@/account/controller';
import { type SignInReturn, sessionStorageOrNull } from '@/account/return';
import { type AutosaveStorage, startAutosave } from '@/autosave/autosave';
import { indexedDbStorage } from '@/autosave/idb';
import { legacySessionSource } from '@/autosave/legacy-session';
import { useBottomPanels } from '@/bottom-panels';
import { Toaster, toast } from '@/components/ui/toast';
import { config } from '@/config';
import { ElevationProfileContext } from '@/elevation/context';
import { createElevationProfile } from '@/elevation/controller';
import { ElevationProfile } from '@/elevation/ElevationProfile';
import { getEngine } from '@/engine/engine';
import { stopReportingOnLeave } from '@/errors/tracking';
import { FeedbackButton } from '@/feedback/FeedbackButton';
import { createFailureGate } from '@/layers/basemap-fallback';
import { buildCatalog } from '@/layers/catalog';
import { PLACES_CODE } from '@/layers/far-places';
import { TRAILS_CODE } from '@/layers/far-trails';
import { LayerSwitcher } from '@/layers/LayerSwitcher';
import { isImagery } from '@/layers/quick-layers';
import { BASEMAP_FALLBACKS } from '@/layers/selection';
import { TERRAIN_CODE } from '@/layers/terrain';
import { RoutePageContext } from '@/route-page/context';
import { createRoutePage, type ShareSheet, systemShareSheet } from '@/route-page/controller';
import { RoutePage } from '@/route-page/RoutePage';
import { ShareRouteDialog } from '@/route-page/ShareRouteDialog';
import { createRouteEditing } from '@/routing/editing';
import { RouteEditingContext } from '@/routing/editing-context';
import { MapMenu } from '@/routing/MapMenu';
import { createRouter, type Router } from '@/routing/router';
import { AppStoreContext, useAppStore } from '@/state/context';
import { parseHash, parseView } from '@/state/hash';
import type { AppStore } from '@/state/store';
import { bindAppStore, startAppStore } from '@/state/sync';
import { createStatistics } from '@/statistics/statistics';
import { takeSwitch } from '@/statistics/switch';
import { watchActions } from '@/statistics/watch';
import type { StreetViewApi } from '@/streetview/api';
import { StreetViewContext } from '@/streetview/context';
import { createStreetView } from '@/streetview/controller';
import { COVERAGE_CODE, COVERAGE_TITLE } from '@/streetview/coverage';
import { googleStreetView } from '@/streetview/google';
import { StreetViewPanel } from '@/streetview/StreetViewPanel';
import { createTrackActions, type NoticeAction, type TrackActionsDeps, writeClipboardItem } from '@/tracks/actions';
import { TrackActionsContext } from '@/tracks/actions-context';
import type { Place } from '@/tracks/auto-name';
import { isTrackParam } from '@/tracks/links';
import { shortLinkKey } from '@/tracks/short-link';
import { CopyFallbackDialog } from '@/tracks/TrackDialogs';
import { isNewBrowser, showsFirstVisitCard } from './first-visit';
import { BaseMap } from './map/BaseMap';
import { loadPosition, refreshPosition } from './map/locate';
import { MapActions } from './map/MapActions';
import { MapButtons } from './map/MapButtons';
import { loadedPlaces } from './map/places';
import { NewYearSnow } from './seasonal/NewYearSnow';
import { TopBar } from './TopBar';

export function localStorageOrNull(): Storage | null {
    try {
        return window.localStorage;
    } catch {
        // the access to the storage is blocked (site settings): the app works with the defaults
        return null;
    }
}

// A visit without a view and without tracks in the address starts at the last position of the user
// (moveMapToCurrentLocation of the old client)
function startsAtPosition({ pathname, hash }: Location): boolean {
    // the map of a page of a route goes to the route
    if (shortLinkKey(pathname) !== null) {
        return false;
    }
    const params = parseHash(hash);
    return !parseView(params.get('m')) && ![...params.keys()].some(isTrackParam);
}

function startStore(): AppStore {
    const [lat, lng] = config.defaultLocation;
    const position = startsAtPosition(window.location) ? loadPosition(localStorageOrNull()) : null;
    return startAppStore({
        catalog: buildCatalog({
            pixelRatio: window.devicePixelRatio,
            language: navigator.language,
            corsProxyUrl: config.corsProxyUrl,
        }),
        corsProxyUrl: config.corsProxyUrl,
        defaultView: { ...(position ?? { lat, lng }), zoom: config.defaultZoom },
        hash: window.location.hash,
        storage: localStorageOrNull(),
    });
}

interface AppProps {
    transformRequest?: RequestTransformFunction;
    mapRef?: Ref<MapRef>;
    // the track network (storage, proxy) and the clipboard: the browser tests put in their own, and they do not use
    // the network
    fetch?: typeof fetch;
    writeClipboard?: TrackActionsDeps['writeClipboard'];
    // the router: the browser tests put in a fake one; by default, the engine or the server from config
    router?: Router;
    // the autosave storage of the tracks: by default, IndexedDB nakarte-web that takes the last session of the old
    // client (database sessions); null means no saves; the browser tests put in their own, so that renders of App on
    // one page do not see the tracks of each other
    autosave?: AutosaveStorage | null;
    // Street View: by default, the Google Maps JavaScript API; the browser tests put in a fake window without the
    // network
    streetView?: StreetViewApi;
    // error toast after the start: main.tsx passes the failed import of moved data (move/move-in.ts). The toast
    // manager has no listener before Toaster mounts, so the toast waits for an effect of App
    notice?: string | null;
    // the named places for the name of a new track: by default, the places in the vector tiles that the map has
    // loaded (map/places.ts); the browser tests put in their own list
    places?: () => readonly Place[];
    // the date for the name of a new track without places
    now?: () => Date;
    // the return from the Google sign-in, read from the address before the render (account/return.ts)
    signInReturn?: SignInReturn | null;
    // leaves for the Google page in this tab; the browser tests put in their own
    openPage?: (url: string) => void;
    // the picture of a shared route for messengers; tests give a fake one, because the real one is a second map
    drawCard?: TrackActionsDeps['drawCard'];
    // the share sheet of the system: by default, the one of the browser on a phone; null means there is none
    shareSheet?: ShareSheet | null;
    // the origin of the page for the usage statistics: they go only from the site itself; a browser test gives the
    // origin of the site
    statisticsOrigin?: string;
}

// The height of the bottom panels is in CSS variables on <html>: a panorama above the elevation profile starts at
// --profile-inset; the profile button, the map attribution and the toasts go above both (--bottom-inset), and the top
// bar with the editor panels (TopBar.tsx) limits its height by it. The variables are on <html>, because Base UI renders
// the toasts into a portal outside <main>. On a phone --sheet-inset is the sheet of the page of a route
// (PageSheet.tsx) or the card of the selected track (TrackCard.tsx)
function BottomInset() {
    const { profile, panorama, sideBySide, profileHeight, panoramaHeight } = useBottomPanels();
    useEffect(() => {
        const root = document.documentElement;
        const profileInset = profile ? `(${profileHeight} + 0.75rem)` : '0px';
        // side by side, both panels have one height, and the panorama stands at the bottom of the window
        const panoramaInset = panorama && !sideBySide ? `(${panoramaHeight} + 0.75rem)` : '0px';
        root.style.setProperty('--profile-inset', profile && !sideBySide ? `calc${profileInset}` : '0px');
        root.style.setProperty('--bottom-inset', `calc(${profileInset} + ${panoramaInset} + var(--sheet-inset, 0px))`);
        return () => {
            root.style.removeProperty('--profile-inset');
            root.style.removeProperty('--bottom-inset');
        };
    }, [profile, panorama, sideBySide, profileHeight, panoramaHeight]);
    return null;
}

// <html> has the attribute data-imagery while the basemap is satellite imagery: index.css makes the glass more opaque.
// On <html>, as the variables above: menus, dialogs and tooltips are in portals
function GlassOverImagery() {
    const imagery = useAppStore((state) => isImagery(state.layers.get(state.selection.base)));
    useEffect(() => {
        document.documentElement.toggleAttribute('data-imagery', imagery);
        return () => document.documentElement.removeAttribute('data-imagery');
    }, [imagery]);
    return null;
}

// a notice with an action («Undo» of a track removal) stays 7 s: the default 5 s is short to read it and to decide
// (the design audit of 2026-12-14 asks for 6 to 8 s)
const ACTION_TOAST_MS = 7000;

function notify(title: string, type?: 'error' | 'success', action?: NoticeAction) {
    if (!action) {
        toast.add({ title, type });
        return;
    }
    let pressed = false;
    // Base UI does not close a toast on its action button
    const id = toast.add({
        title,
        type,
        timeout: ACTION_TOAST_MS,
        onClose: () => {
            if (!pressed) {
                action.expired?.();
            }
        },
        actionProps: {
            children: action.label,
            onClick: () => {
                pressed = true;
                toast.close(id);
                action.run();
            },
        },
    });
}

// A browser that leaves the page stops the loads that run, and the error of a stopped import() is not a defect
function leaveForPage(url: string) {
    stopReportingOnLeave();
    window.location.assign(url);
}

function deferred() {
    let resolve!: () => void;
    const promise = new Promise<void>((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

export function App({
    transformRequest,
    mapRef,
    fetch = window.fetch.bind(window),
    writeClipboard,
    router,
    autosave,
    streetView,
    notice,
    places,
    now,
    signInReturn = null,
    openPage = leaveForPage,
    drawCard,
    shareSheet,
    statisticsOrigin = window.location.origin,
}: AppProps) {
    // the map for the code outside of React (the places of a new track); the reference of the caller gets it too
    const map = useRef<MapRef | null>(null);
    const setMap = useCallback(
        (instance: MapRef | null) => {
            map.current = instance;
            if (typeof mapRef === 'function') {
                mapRef(instance);
            } else if (mapRef) {
                mapRef.current = instance;
            }
        },
        [mapRef],
    );
    // Strict Mode runs effects twice in dev: the ref keeps it one toast
    const noticeShown = useRef(false);
    useEffect(() => {
        if (notice && !noticeShown.current) {
            noticeShown.current = true;
            notify(notice, 'error');
        }
    }, [notice]);
    // before the store: its start writes the first settings
    const [newBrowser] = useState(() => isNewBrowser(localStorageOrNull()));
    const [firstVisit] = useState(() => showsFirstVisitCard(localStorageOrNull(), window.location));
    // after the two reads above: the switch and the memory of the statistics are keys of the app too. Before the store: it
    // reads the address, and the switch must not stay there
    const [statistics] = useState(() => {
        const storage = localStorageOrNull();
        takeSwitch(window, storage);
        return createStatistics({
            url: statisticsOrigin === config.siteOrigin ? config.accountUrl : null,
            fetch,
            storage,
            newBrowser,
            privacyControl: (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true,
        });
    });
    const { count } = statistics;
    const [store] = useState(startStore);
    const [atPosition] = useState(() => startsAtPosition(window.location));
    // whether to fall back from a basemap on an error of its source (layers/basemap-fallback.ts): it remembers which
    // basemaps already showed tiles
    const [failureGate] = useState(() => createFailureGate());
    useEffect(() => {
        if (atPosition) {
            refreshPosition(navigator.geolocation, localStorageOrNull(), (position) =>
                store.getState().requestView({ ...position, zoom: config.defaultZoom }),
            );
        }
    }, [atPosition, store]);
    const [autosaveStorage] = useState(() =>
        autosave === undefined ? { ...indexedDbStorage(), legacy: legacySessionSource() } : autosave,
    );
    const [restored] = useState(deferred);
    const [sources] = useState(() => ({
        fetch,
        corsProxyUrl: config.corsProxyUrl,
        tracksStorageServer: config.tracksStorageServer,
        elevationsServer: config.elevationsServer,
    }));
    const [trackActions] = useState(() =>
        createTrackActions({
            store,
            sources,
            // the page uses these actions, so it comes after them
            openReceived: (route, fit, inPlace) => routePage.openReceived(route, fit, inPlace),
            notify,
            location: () => window.location,
            writeClipboard,
            restored: restored.promise,
            drawCard:
                drawCard ??
                (async (track, profile, signal) => {
                    const { createDrawCard } = await import('@/share-card/draw');
                    return createDrawCard(transformRequest)(track, profile, signal);
                }),
            count,
        }),
    );
    const [routePage] = useState(() =>
        createRoutePage({
            store,
            sources,
            storeRoute: trackActions.storeRoute,
            prepareCard: trackActions.prepareCard,
            findPhotos: trackActions.findPhotos,
            notify,
            window,
            origin: () => window.location.origin,
            writeClipboard: writeClipboard ?? writeClipboardItem,
            shareSheet: shareSheet === undefined ? systemShareSheet() : shareSheet,
            restored: restored.promise,
            count,
        }),
    );
    // Autosave is in an effect, not in an initializer: Strict Mode calls the effect two times, and the first instance
    // stops before the read ends, without adding tracks. restored lets in the tracks from the address only after the
    // read of the live instance (design add-web-autosave, «Восстановление и треки из адреса»).
    useEffect(() => {
        if (!autosaveStorage) {
            restored.resolve();
            return;
        }
        let active = true;
        const saving = startAutosave(store, autosaveStorage);
        saving.restored.finally(() => {
            if (active) {
                restored.resolve();
            }
        });
        const flush = () => saving.flush();
        const onHidden = () => {
            if (document.visibilityState === 'hidden') {
                saving.flush();
            }
        };
        window.addEventListener('pagehide', flush);
        document.addEventListener('visibilitychange', onHidden);
        return () => {
            active = false;
            // an unmount is like leaving the page: the code writes the unsaved changes (this is how the browser tests
            // "reload" App)
            saving.flush();
            saving.stop();
            window.removeEventListener('pagehide', flush);
            document.removeEventListener('visibilitychange', onHidden);
        };
    }, [store, autosaveStorage, restored]);
    const [routeEditing] = useState(() =>
        createRouteEditing({
            store,
            router:
                router ??
                createRouter({
                    engine: config.routingEngine,
                    routingServer: config.routingServer,
                    fetch,
                    getEngine,
                }),
            engine: config.routingEngine,
            notify,
            storage: localStorageOrNull(),
            places: places ?? (() => loadedPlaces(map.current?.getMap())),
            now,
            count,
        }),
    );
    const [streetViewMode] = useState(() =>
        createStreetView({ store, api: streetView ?? googleStreetView(config.googleMapsApiKey), notify }),
    );
    const [elevationProfile] = useState(() =>
        createElevationProfile({ store, source: { fetch, url: config.elevationsServer }, notify, count }),
    );
    useEffect(() => elevationProfile.start(), [elevationProfile]);
    const [account] = useState(() =>
        createAccount({
            store,
            api: createAccountApi(config.accountUrl, fetch),
            notify,
            mapHash: () => routePage.mapHash(),
            openRoute: trackActions.showTrack,
            openPage,
            storage: localStorageOrNull(),
            session: sessionStorageOrNull(),
            stats: elevationProfile.stats,
            count,
        }),
    );
    useEffect(() => watchActions(store, account.store, count), [store, account, count]);
    // Strict Mode runs effects twice in dev: the ref keeps it one start
    const visited = useRef(false);
    useEffect(() => {
        if (!visited.current) {
            visited.current = true;
            statistics.visit();
        }
    }, [statistics]);
    // the switch in an open tab. popstate, not hashchange, and before routePage.start(): the page of a route remembers
    // the address of the map on popstate, and the switch must be gone by then
    useEffect(() => {
        const onSwitch = () => takeSwitch(window, localStorageOrNull());
        window.addEventListener('popstate', onSwitch);
        return () => window.removeEventListener('popstate', onSwitch);
    }, []);
    useEffect(() => account.start(signInReturn, restored.promise), [account, signInReturn, restored]);
    // before bindAppStore: the page of a link takes the address before the map writes its parameters there
    useEffect(() => routePage.start(), [routePage]);
    useEffect(
        () => bindAppStore(store, window, localStorageOrNull(), trackActions.openTrackParams),
        [store, trackActions],
    );
    // if the user selected an activity before, the engine warms up at the page load (spec browser-routing-engine); the
    // engine is a singleton, so a second call in Strict Mode does not create it again
    useEffect(() => routeEditing.warmUp(), [routeEditing]);

    function showTileError(code: string, status: number | undefined, tile: boolean) {
        // a basemap with a fallback (OpenFreeMap Outdoor without an SLA, Tracestrack Topo without a key or quota) would
        // leave a gray background on a failure, so instead of an error toast the code falls back to the next one in
        // the chain Of → Tt → O (spec map-layers, «Откат подложки при ошибке тайлов»). failureGate decides when to
        // fall back: a single network failure of a basemap that already showed tiles does not make it fall back. The
        // code silently discards the errors of its tiles that come after the basemap change
        const next = BASEMAP_FALLBACKS[code];
        if (next) {
            if (failureGate.isFailing(code, { status, tile }) && store.getState().fallBackBase(code)) {
                const { layers } = store.getState();
                toast.add({
                    id: `basemap-fallback:${code}`,
                    title: `${layers.get(code)?.title ?? code} is unavailable`,
                    description: `Switched to ${layers.get(next)?.title ?? next}`,
                    type: 'error',
                });
            }
            return;
        }
        // the quiet relief and contour lines of the vector basemap, its trails and places on the far zooms: the map is
        // good without them, and the user did not turn them on
        if ([TERRAIN_CODE, TRAILS_CODE, PLACES_CODE].includes(code)) {
            return;
        }
        // 404 means "no tile" for regional and sparse layers (Mt inside its bounds), and it is not an error
        if (status === 404) {
            return;
        }
        // for an empty tile of a date (no imagery of the tile on that day), GIBS answers sometimes with a transparent
        // PNG and sometimes with 500, mixed (checked with curl on 2026-10-12, design add-dated-imagery): a toast for
        // each such tile would be false. An empty layer is visible without a toast
        if (store.getState().layers.get(code)?.dated) {
            return;
        }
        // the same rule as for the fallback: a single failure of a layer that already showed tiles (a network change,
        // a wake from sleep, one 5xx) gives no toast, the toast comes when the service refuses or the failures repeat
        if (!failureGate.isFailing(code, { status, tile })) {
            return;
        }
        // a constant id per layer: Base UI updates a toast with the same id in place, so a series of errors gives one
        // toast
        toast.add({
            id: `tile-error:${code}`,
            title: 'Map tiles failed to load',
            description: code === COVERAGE_CODE ? COVERAGE_TITLE : (store.getState().layers.get(code)?.title ?? code),
            type: 'error',
        });
    }

    return (
        <AppStoreContext value={store}>
            <TrackActionsContext value={trackActions}>
                <RouteEditingContext value={routeEditing}>
                    <RoutePageContext value={routePage}>
                        <ElevationProfileContext value={elevationProfile}>
                            <AccountContext value={account}>
                                <StreetViewContext value={streetViewMode}>
                                    <BottomInset />
                                    <GlassOverImagery />
                                    <Toaster>
                                        <main
                                            className="fixed inset-0 overflow-hidden"
                                            // the user can drop track files on the map (onFileDragDrop of the old client)
                                            onDragOver={(event) => event.preventDefault()}
                                            onDrop={(event) => {
                                                event.preventDefault();
                                                if (event.dataTransfer.files.length) {
                                                    trackActions.openFiles([...event.dataTransfer.files]);
                                                }
                                            }}
                                        >
                                            <BaseMap
                                                onTileError={showTileError}
                                                onTileLoad={failureGate.tileLoaded}
                                                transformRequest={transformRequest}
                                                ref={setMap}
                                            >
                                                {/* before MapButtons: the controls on the right go in the mount order
                                            (control-portal.tsx) */}
                                                <LayerSwitcher notify={notify} />
                                                <MapButtons
                                                    notify={notify}
                                                    storage={localStorageOrNull()}
                                                    attributionOpen={newBrowser}
                                                />
                                                <NewYearSnow now={now} />
                                            </BaseMap>
                                            <TopBar
                                                fetch={fetch}
                                                firstVisit={firstVisit}
                                                onPlaceFound={() => count('search-used')}
                                            />
                                            <RoutePage />
                                            <MapActions fetch={fetch} now={now} />
                                            <FeedbackButton fetch={fetch} notify={notify} />
                                            <ElevationProfile />
                                            <StreetViewPanel />
                                            <MapMenu />
                                            <ShareRouteDialog />
                                            <CopyFallbackDialog />
                                            <AccountDialogs />
                                        </main>
                                    </Toaster>
                                </StreetViewContext>
                            </AccountContext>
                        </ElevationProfileContext>
                    </RoutePageContext>
                </RouteEditingContext>
            </TrackActionsContext>
        </AppStoreContext>
    );
}
