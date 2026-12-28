import type { RouteCards } from '@/share-card/route-card';
import type { AppStore } from '@/state/store';
import type { Track } from '@/tracks/model';
import { ShareError, shareBody, storeTracks, trackKey } from '@/tracks/share';
import type { TrackSources } from '@/tracks/sources';

// The upload of one route to the track storage (design route-page, «Upload»): the page, its Share button and the list
// of saved routes use it, so one string goes to the storage once, and its card for messengers too.

// MAX_TRACK_BYTES of workers/tracks: a longer string gives 413 there. The page uploads at each open, so the browser
// does not send megabytes for a sure refusal. The string has only ASCII characters
const MAX_BODY = 2 * 1024 * 1024;

export interface StoredRoute {
    key: string;
    // the card for messengers; never rejects
    card: Promise<void>;
}

export type StoreRoute = (track: Track) => Promise<StoredRoute>;

export function createStoreRoute(deps: {
    store: AppStore;
    sources: Pick<TrackSources, 'fetch' | 'tracksStorageServer'>;
    cards: RouteCards;
}): StoreRoute {
    const { store, sources, cards } = deps;
    const uploads = new Map<string, Promise<StoredRoute>>();

    async function upload(key: string, body: string, track: Track): Promise<StoredRoute> {
        if (body.length > MAX_BODY) {
            throw new ShareError('track is too big', 413);
        }
        await storeTracks(body, sources);
        for (const item of store.getState().tracks) {
            if (item.link?.key === key) {
                store.getState().updateTrack(item.id, { link: { ...item.link, stored: true } });
            }
        }
        return { key, card: cards.attach(key, track) };
    }

    return (track) => {
        if (track.link?.stored) {
            const { key } = track.link;
            return uploads.get(key) ?? Promise.resolve({ key, card: Promise.resolve() });
        }
        const body = shareBody([track], true);
        const key = trackKey(body);
        const running = uploads.get(key);
        if (running) {
            return running;
        }
        const started = upload(key, body, track);
        uploads.set(key, started);
        started.catch(() => uploads.delete(key));
        return started;
    };
}

export const routeKey = (track: Track) => trackKey(shareBody([track], true));
