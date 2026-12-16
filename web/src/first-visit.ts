import { parseHash } from '@/state/hash';
import { isTrackParam } from '@/tracks/links';

// The first visit of a browser (spec web-client, «First visit card»; design first-visit-card): no key of the app in
// localStorage. The app writes the layer settings at each start, so call this before the store starts. The data of the
// old address are already there (move/move-in.ts runs before the render). Without a storage, each visit would look
// like the first one.

const KEY_PREFIX = 'nakarte-web:';

export function isFirstVisit(storage: Storage | null, hash: string): boolean {
    if (!storage) {
        return false;
    }
    for (let i = 0; i < storage.length; i++) {
        if (storage.key(i)?.startsWith(KEY_PREFIX)) {
            return false;
        }
    }
    // a visitor with a track link came to see the track: its card is at the same place
    return ![...parseHash(hash).keys()].some(isTrackParam);
}
