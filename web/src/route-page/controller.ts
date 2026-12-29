import { isRouting } from '@/account/saved-route';
import { parseHash, parseView } from '@/state/hash';
import type { AppStore, FoundPhotos, RouteUpload } from '@/state/store';
import { type Notify, trackBounds } from '@/tracks/actions';
import { prepareImport } from '@/tracks/import-result';
import { keptTracks, type Track } from '@/tracks/model';
import { parseNktkSequence } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';
import { ShareError } from '@/tracks/share';
import { shortLink } from '@/tracks/short-link';
import { fetchOrNull, type TrackSources } from '@/tracks/sources';
import { createPageAddress, type PageWindow } from './address';
import { pageTrack } from './page';
import { routeKey, type StoreRoute } from './upload';

// The page of a route without React (design route-page): opens it, keeps the link of its track, uploads the route and
// finds the photos. The components call these functions, tests give the window, the network and the clipboard.

// a series of changes (the color picker) gives one new address
const LINK_DELAY = 300;
// a look at a route on the way to another one does not upload it
const UPLOAD_DELAY = 1000;
// the storage counts requests per minute (spec worker-limits)
const LIMIT_DELAY = 60_000;

// there is nothing to share, and the user already knows why
class NoRoute extends Error {}

export type ShareSheet = (data: { title: string; url: string }) => Promise<void>;

// Only for a finger: browsers on a computer can have a share sheet too, but there one press must copy the link (the owner
// 2026-12-29, design calm-editor-and-copy-link)
export function systemShareSheet(): ShareSheet | null {
    return typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches
        ? (data) => navigator.share(data)
        : null;
}

export interface RoutePageDeps {
    store: AppStore;
    sources: Pick<TrackSources, 'fetch' | 'tracksStorageServer'>;
    storeRoute: StoreRoute;
    findPhotos: (track: Track, onFound: (photos: RoutePhoto[]) => void, signal: AbortSignal) => Promise<unknown>;
    notify: Notify;
    window: PageWindow;
    origin: () => string;
    writeClipboard: (text: Promise<string>) => Promise<void>;
    // the share sheet of the system; null: the link goes to the clipboard
    shareSheet: ShareSheet | null;
    // the tracks of the autosave are in the list
    restored: Promise<unknown>;
    online?: () => boolean;
    delays?: { link: number; upload: number; limit: number };
}

export function createRoutePage(deps: RoutePageDeps) {
    const { store, sources, storeRoute, notify, shareSheet, writeClipboard } = deps;
    const online = deps.online ?? (() => navigator.onLine);
    const delays = deps.delays ?? { link: LINK_DELAY, upload: UPLOAD_DELAY, limit: LIMIT_DELAY };
    const state = () => store.getState();
    const findTrack = (id: string) => state().tracks.find((track) => track.id === id);
    const address = createPageAddress({
        store,
        window: deps.window,
        openKey: (key) => void openKey(key),
        openTrack: (trackId) => open(trackId),
    });

    function setLink(track: Track) {
        if (!track.link && !isRouting(track)) {
            state().updateTrack(track.id, { link: { key: routeKey(track) } });
        }
    }

    // fit: the map goes to the route, because the page covers a part of the map
    // inPlace: a link without a view, there is no position of the map to go back to
    function open(trackId: string, fit = true, inPlace = false) {
        const track = findTrack(trackId);
        if (!track) {
            return;
        }
        // before the page, so the address is ready at once
        setLink(track);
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

    // A reload of the page of my route gives my track and not a second copy: by the key of the link or, for a track
    // from the time before the page, by the key of its string
    function ownTrack(key: string): Track | undefined {
        const tracks = keptTracks(state().tracks);
        return (
            tracks.find((track) => track.link?.key === key) ??
            tracks.find((track) => !track.link && !isRouting(track) && routeKey(track) === key)
        );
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
            open(own.id, fit);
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
            const [track] = state().addTracks([{ ...tracks[0], link: { key, received: true, stored: true } }]);
            open(track.id, fit);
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

    // The link of the track of the page: a change of the route takes it away (updateTrack), then the page needs a new
    // address
    let linkTimer: ReturnType<typeof setTimeout> | undefined;

    function keepLink(track: Track | null) {
        clearTimeout(linkTimer);
        linkTimer = undefined;
        if (track && !track.link && !isRouting(track)) {
            linkTimer = setTimeout(() => {
                const current = findTrack(track.id);
                if (current) {
                    setLink(current);
                }
            }, delays.link);
        }
    }

    // The upload of the page. `planned` is the key whose upload waits, goes on or failed
    let planned: string | null = null;
    let uploadTimer: ReturnType<typeof setTimeout> | undefined;

    function setUpload(upload: RouteUpload | null) {
        const old = state().routeUpload;
        if (old?.key !== upload?.key || old?.state !== upload?.state) {
            state().setRouteUpload(upload);
        }
    }

    function planUpload(key: string, delay: number) {
        clearTimeout(uploadTimer);
        planned = key;
        setUpload({ key, state: 'waiting' });
        uploadTimer = setTimeout(() => void upload(key), delay);
    }

    async function upload(key: string) {
        const track = pageTrack(state());
        if (track?.link?.key !== key) {
            return;
        }
        try {
            await storeRoute(track);
        } catch (error) {
            if (planned === key) {
                uploadFailed(key, error);
            }
        }
    }

    function uploadFailed(key: string, error: unknown) {
        const status = error instanceof ShareError ? error.status : undefined;
        if (status === 429) {
            planUpload(key, delays.limit);
        } else if (status === 413) {
            setUpload({ key, state: 'tooBig' });
        } else {
            setUpload({ key, state: status === null && !online() ? 'offline' : 'failed' });
        }
    }

    function keepUpload(track: Track | null) {
        const link = track?.link;
        if (!link) {
            clearTimeout(uploadTimer);
            planned = null;
            setUpload(null);
        } else if (link.stored) {
            clearTimeout(uploadTimer);
            planned = null;
            setUpload({ key: link.key, state: 'stored' });
        } else if (planned !== link.key) {
            planUpload(link.key, delays.upload);
        }
    }

    function onOnline() {
        const { routeUpload } = state();
        if (routeUpload?.state === 'offline') {
            planUpload(routeUpload.key, 0);
        }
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

    function watch() {
        const track = pageTrack(state());
        if (track === watched) {
            return;
        }
        watched = track;
        keepLink(track);
        keepUpload(track);
        keepPhotos(track);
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
    async function share(track: Track | Promise<Track | null>) {
        const route = Promise.resolve(track).then(async (item) => {
            if (!item) {
                throw new NoRoute();
            }
            return { title: item.name, stored: await storeRoute(item) };
        });
        const url = (key: string) => shortLink(deps.origin(), key);
        const link = async () => {
            const { stored } = await route;
            await stored.card;
            return url(stored.key);
        };
        try {
            if (shareSheet) {
                const { title, stored } = await route;
                try {
                    await shareSheet({ title, url: url(stored.key) });
                    return;
                } catch (error) {
                    // the user closed the sheet
                    if ((error as Error | null)?.name === 'AbortError') {
                        return;
                    }
                }
            }
            await copy(link());
        } catch (error) {
            if (error instanceof NoRoute) {
                return;
            }
            const message = error instanceof ShareError ? error.message : String(error);
            notify(`Error making link: ${message}`, 'error');
        }
    }

    return {
        start() {
            const target = globalThis.window;
            const unsubscribe = store.subscribe(watch);
            const stopAddress = address.start();
            target?.addEventListener('online', onOnline);
            watch();
            return () => {
                target?.removeEventListener('online', onOnline);
                stopAddress();
                unsubscribe();
                clearTimeout(linkTimer);
                clearTimeout(uploadTimer);
                search?.abort.abort();
                search = null;
                planned = null;
                watched = null;
            };
        },
        open,
        openKey,
        close: () => state().closeRoutePage(),
        mapHash: address.mapHash,
        retryUpload() {
            const { routeUpload } = state();
            if (routeUpload) {
                planUpload(routeUpload.key, 0);
            }
        },
        // a promise: a saved route that is not on the map; null: its load failed and gave a notice
        share,
        // each button that calls share() takes its name and its icon from here, so it says what the press does
        shareName: shareSheet ? 'Share' : 'Copy link',
        sharesBySheet: shareSheet !== null,
        // the first removal makes the found photos the choice of the author: from here they are in the link
        removePhoto(track: Track, photo: RoutePhoto) {
            const { foundPhotos } = state();
            const before = track.photos;
            const shown = before ?? (foundPhotos?.trackId === track.id ? foundPhotos.photos : []);
            const left = shown.filter((item) => item.file !== photo.file);
            state().updateTrack(track.id, { photos: left });
            notify('Photo removed', undefined, {
                label: 'Undo',
                run: () => {
                    const now = findTrack(track.id)?.photos;
                    // without another change the route gets its old link back; else only this photo comes back
                    const photos =
                        now && now !== left ? shown.filter((item) => item === photo || now.includes(item)) : before;
                    state().updateTrack(track.id, { photos });
                },
            });
        },
    };
}

export type RoutePage = ReturnType<typeof createRoutePage>;
