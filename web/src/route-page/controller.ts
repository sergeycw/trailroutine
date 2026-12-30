import { isRouting } from '@/account/saved-route';
import { parseHash, parseView } from '@/state/hash';
import type { AppStore, FoundPhotos } from '@/state/store';
import type { Count } from '@/statistics/events';
import { type Notify, trackBounds } from '@/tracks/actions';
import { prepareImport } from '@/tracks/import-result';
import { type GeoData, isReceived, keptTracks, type Track } from '@/tracks/model';
import { parseNktkSequence } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';
import { ShareError } from '@/tracks/share';
import { shortLink } from '@/tracks/short-link';
import { fetchOrNull, type TrackSources } from '@/tracks/sources';
import { createPageAddress, type PageWindow } from './address';
import { pageTrack } from './page';
import { routeKey, type StoreRoute } from './upload';

// The page of a shared route and the dialog «Share route» without React (designs route-page and card-for-own-routes):
// opens the page of a link, keeps or drops its route, finds the photos and makes the link. The components call these
// functions, tests give the window, the network and the clipboard.

export type ShareSheet = (data: { title: string; url: string }) => Promise<void>;

// Only for a finger: browsers on a computer can have a share sheet too, but there one press must copy the link (the owner
// 2026-12-29, design calm-editor-and-copy-link)
export function systemShareSheet(): ShareSheet | null {
    return typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches
        ? (data) => navigator.share(data)
        : null;
}

// What the author changed in the dialog
export interface ShareChoice {
    description: string;
    // the photos that are left after the author removed one: the choice stays with the route
    photos?: readonly RoutePhoto[];
    // the found photos of the dialog without a change of the author: only the link gets them. In the route they would
    // give «Save changes» to a route of the account after each link (design share-shown-photos)
    foundPhotos?: readonly RoutePhoto[];
}

export interface RoutePageDeps {
    store: AppStore;
    sources: Pick<TrackSources, 'fetch' | 'tracksStorageServer'>;
    storeRoute: StoreRoute;
    // starts the picture for messengers; it is not sent until the upload of the route
    prepareCard: (track: Track) => void;
    findPhotos: (track: Track, onFound: (photos: RoutePhoto[]) => void, signal: AbortSignal) => Promise<unknown>;
    notify: Notify;
    window: PageWindow;
    origin: () => string;
    writeClipboard: (text: Promise<string>) => Promise<void>;
    // the share sheet of the system; null: the link goes to the clipboard
    shareSheet: ShareSheet | null;
    // the tracks of the autosave are in the list
    restored: Promise<unknown>;
    // usage statistics (statistics/events.ts)
    count?: Count;
}

export function createRoutePage(deps: RoutePageDeps) {
    const { store, sources, storeRoute, notify, shareSheet, writeClipboard, count = () => {} } = deps;
    const state = () => store.getState();
    const findTrack = (id: string) => state().tracks.find((track) => track.id === id);
    const address = createPageAddress({
        store,
        window: deps.window,
        openKey: (key) => void openKey(key),
        openTrack: (trackId) => open(trackId),
    });

    // fit: the map goes to the route, because the page covers a part of the map
    // inPlace: a link without a view, there is no position of the map to go back to
    function open(trackId: string, fit = true, inPlace = false) {
        const track = findTrack(trackId);
        if (!track) {
            return;
        }
        if (inPlace) {
            address.openInPlace(() => state().openRoutePage(trackId));
        } else {
            state().openRoutePage(trackId);
        }
        const bounds = fit ? trackBounds([track]) : null;
        if (bounds) {
            state().requestBounds(bounds);
        }
    }

    // My link gives my track and not a second copy: by the key of the link or, for a track without one, by the key of
    // its string
    function ownTrack(key: string): Track | undefined {
        const tracks = keptTracks(state().tracks);
        return (
            tracks.find((track) => track.link?.key === key) ??
            tracks.find((track) => !track.link && !isRouting(track) && routeKey(track) === key)
        );
    }

    // My route has no page: its card shows, as after a click in the list
    function showOwn(track: Track, fit: boolean) {
        state().closeRoutePage();
        if (!track.visible) {
            state().updateTrack(track.id, { visible: true });
        }
        state().selectTrack(track.id);
        const bounds = fit ? trackBounds([track]) : null;
        if (bounds) {
            state().requestBounds(bounds);
        }
    }

    // The one route of a link. Until «Add to tracks» it is not in the list (keptTracks), and watch() removes it with
    // its page
    function openReceived(route: GeoData, fit = true, inPlace = false) {
        const [track] = state().addTracks([{ ...route, link: { key: '', ...route.link, received: true } }]);
        // the key needs the color, and a route without one gets it in the list
        const key = route.link?.key || routeKey(track);
        const own = ownTrack(key);
        if (own) {
            state().removeTracks([track.id]);
            showOwn(own, fit);
            return;
        }
        // the same link again while its page is open
        const shown = state().tracks.find((item) => item.id !== track.id && isReceived(item) && item.link?.key === key);
        if (shown) {
            state().removeTracks([track.id]);
            open(shown.id, fit);
            return;
        }
        state().updateTrack(track.id, { link: { ...route.link, key, received: true } });
        open(track.id, fit, inPlace);
        count('link-opened');
    }

    const saved = (track: Track): Track => ({
        ...track,
        link: track.link && { key: track.link.key, stored: track.link.stored },
        fromLink: true,
    });

    // «Add to tracks» of a received route: it is a route of this browser now, and its card takes the place of the page.
    // The map keeps its position
    function save(track: Track) {
        const { link, fromLink } = saved(track);
        state().updateTrack(track.id, { link, fromLink });
        state().closeRoutePage();
    }

    async function openKey(key: string) {
        state().setLinkPage({ key, state: 'loading' });
        const page = state().routePage;
        // the user left or opened another page during the wait
        const left = () => state().routePage !== page;
        // a position in the address wins over the bounds of the route, as in the links #nktl=
        const fit = parseView(parseHash(deps.window.location.hash).get('m')) === null;
        await deps.restored;
        if (left()) {
            return;
        }
        const own = ownTrack(key);
        if (own) {
            showOwn(own, fit);
            return;
        }
        const response = await fetchOrNull(sources, `${sources.tracksStorageServer}/track/${key}`);
        const text = response?.ok ? await response.text().catch(() => null) : null;
        if (left()) {
            return;
        }
        if (text === null) {
            state().setLinkPage({ key, state: response?.status === 404 ? 'missing' : 'failed' });
            return;
        }
        const { tracks, messages } = prepareImport(parseNktkSequence(text));
        for (const message of messages) {
            notify(message, 'error');
        }
        if (tracks.length === 0) {
            state().setLinkPage({ key, state: 'missing' });
            return;
        }
        if (tracks.length === 1) {
            openReceived({ ...tracks[0], link: { key, stored: true } }, fit);
            return;
        }
        const added = state().addTracks(tracks);
        state().closeRoutePage();
        showSeveral(added);
    }

    function showSeveral(added: readonly Track[]) {
        const bounds = trackBounds(added);
        if (bounds) {
            state().requestBounds(bounds);
        }
        state().setTracksPanel('tracks');
    }

    // The photos that the app finds: not in the track, so the address does not change with them
    const found = new WeakMap<Track['segments'], readonly RoutePhoto[]>();
    let search: { segments: Track['segments']; abort: AbortController } | null = null;

    function keepPhotos(track: Track | null) {
        const wanted =
            track && track.photos === undefined && track.segments.some((line) => line.length > 1) && !isRouting(track)
                ? track
                : null;
        if (search && search.segments !== wanted?.segments) {
            search.abort.abort();
            search = null;
        }
        if (!wanted || search) {
            return;
        }
        const { segments, id: trackId } = wanted;
        const ready = found.get(segments);
        if (ready) {
            const shown = state().foundPhotos;
            if (shown?.trackId !== trackId || shown.photos !== ready) {
                state().setFoundPhotos({ trackId, photos: ready, searching: false });
            }
            return;
        }
        const current = { segments, abort: new AbortController() };
        search = current;
        let photos: readonly RoutePhoto[] = [];
        const show = (next: FoundPhotos) => {
            if (search === current) {
                state().setFoundPhotos(next);
            }
        };
        show({ trackId, photos, searching: true });
        deps.findPhotos(
            wanted,
            (next) => {
                photos = next;
                show({ trackId, photos, searching: true });
            },
            current.abort.signal,
        )
            .then(() => found.set(segments, photos))
            // no network: the page has no photos, the next open tries again
            .catch(() => {})
            .finally(() => {
                show({ trackId, photos, searching: false });
                if (search === current && found.has(segments)) {
                    search = null;
                }
            });
    }

    let watched: Track | null = null;
    let received: string | null = null;

    // The user left the page of a received route without «Add to tracks»: the route leaves the map, and the notice can
    // bring it back
    function dropReceived() {
        const { routePage, tracks } = state();
        const left = received;
        received = routePage && 'trackId' in routePage ? routePage.trackId : null;
        const index = left === received ? -1 : tracks.findIndex((item) => item.id === left);
        const track = tracks[index];
        if (!track || !isReceived(track)) {
            return;
        }
        state().removeTracks([track.id]);
        notify('Route not added', undefined, { label: 'Add', run: () => saveDropped(track, index) });
    }

    function saveDropped(track: Track, index: number) {
        const key = track.link?.key ?? '';
        const own = ownTrack(key);
        // the user can open the link again before the press
        const open = state().tracks.find((item) => isReceived(item) && item.link?.key === key);
        if (own) {
            showOwn(own, false);
        } else if (open) {
            save(open);
        } else {
            state().restoreTracks([{ track: saved(track), index }]);
            showOwn(track, false);
        }
    }

    // the route of the dialog as it is now: its name or its line can change while the dialog is open
    function sharedTrack(): Track | null {
        const { sharing } = state();
        return sharing && (findTrack(sharing.id) ?? sharing);
    }

    function watch() {
        dropReceived();
        const track = sharedTrack() ?? pageTrack(state());
        if (track === watched) {
            return;
        }
        watched = track;
        keepPhotos(track);
    }

    // a promise: a saved route that is not on the map; null: its load failed and gave a notice
    async function openShare(track: Track | Promise<Track | null>) {
        const route = await track;
        if (route) {
            deps.prepareCard(route);
            state().setSharing(route);
        }
    }

    // The main button of the dialog. The text and the photos stay with the route, so the next link has them too. A
    // saved route that is not on the map gives them only to the link. true: the user has the link
    function shareRoute(route: Track, { description, photos, foundPhotos }: ShareChoice): Promise<boolean> {
        const listed = findTrack(route.id);
        const text = description.trim() || undefined;
        const changes = {
            ...(text === (listed ?? route).description ? {} : { description: text }),
            ...(photos ? { photos } : {}),
        };
        const changed = Object.keys(changes).length > 0;
        const onlyInLink = foundPhotos?.length ? { photos: foundPhotos } : null;
        if (!listed) {
            return share(changed || onlyInLink ? { ...route, ...changes, ...onlyInLink, link: undefined } : route);
        }
        if (changed) {
            state().updateTrack(route.id, changes);
        }
        const track = findTrack(route.id) ?? listed;
        // a route that came by a link and did not change goes on with the same link: a second key would make a copy of
        // the route when this person opens the first link again
        const sameLink = track.fromLink && track.link;
        if (onlyInLink && !sameLink && !isRouting(track)) {
            const sent = { ...track, ...onlyInLink, link: undefined };
            const link = { key: routeKey(sent) };
            state().updateTrack(track.id, { link });
            return share({ ...sent, link });
        }
        if (track.link || isRouting(track)) {
            return share(track);
        }
        const link = { key: routeKey(track) };
        state().updateTrack(track.id, { link });
        return share({ ...track, link });
    }

    async function copy(link: Promise<string>) {
        let clipboard: Promise<void>;
        try {
            clipboard = writeClipboard(link);
        } catch (error) {
            clipboard = Promise.reject(error);
        }
        clipboard.catch(() => {});
        const text = await link;
        try {
            await clipboard;
            notify('Link copied', 'success');
        } catch {
            state().setCopyFallback({ title: 'Link to the route', text });
        }
    }

    // The system sheet does not wait for the card: the browser allows it only a short time after the press. The
    // clipboard gets its promise at once, so the link waits for the card there
    async function share(track: Track): Promise<boolean> {
        const url = (key: string) => shortLink(deps.origin(), key);
        const route = storeRoute(track);
        const link = async () => {
            const stored = await route;
            await stored.card;
            return url(stored.key);
        };
        try {
            if (shareSheet) {
                const stored = await route;
                try {
                    await shareSheet({ title: track.name, url: url(stored.key) });
                    count('route-shared');
                    return true;
                } catch (error) {
                    // the user closed the sheet
                    if ((error as Error | null)?.name === 'AbortError') {
                        return false;
                    }
                }
            }
            await copy(link());
            count('route-shared');
            return true;
        } catch (error) {
            const message = error instanceof ShareError ? error.message : String(error);
            notify(`Error making link: ${message}`, 'error');
            return false;
        }
    }

    return {
        start() {
            const unsubscribe = store.subscribe(watch);
            const stopAddress = address.start();
            watch();
            return () => {
                stopAddress();
                unsubscribe();
                search?.abort.abort();
                search = null;
                watched = null;
            };
        },
        open,
        openKey,
        openReceived,
        save,
        close() {
            address.returnToView();
            state().closeRoutePage();
        },
        mapHash: address.mapHash,
        openShare,
        // the link of a route can come after its dialog closed and another one opened
        closeShare: (track: Track) => {
            if (state().sharing?.id === track.id) {
                state().setSharing(null);
            }
        },
        shareRoute,
        // the main button of the dialog takes its name and its icon from here, so it says what the press does
        shareName: shareSheet ? 'Share' : 'Copy link',
        sharesBySheet: shareSheet !== null,
    };
}

export type RoutePage = ReturnType<typeof createRoutePage>;
