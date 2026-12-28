import { parseHash } from '@/state/hash';
import { isTrackParam } from '@/tracks/links';
import { shortLinkKey } from '@/tracks/short-link';

// The first visit of a browser: no key of the app in localStorage (design first-visit-card). The app writes the layer
// settings at each start, so call these functions before the store starts. The data of the old address are already
// there (move/move-in.ts runs before the render).

const KEY_PREFIX = 'nakarte-web:';

// Without a storage, each visit is a new one
export function isNewBrowser(storage: Storage | null): boolean {
    if (!storage) {
        return true;
    }
    for (let i = 0; i < storage.length; i++) {
        if (storage.key(i)?.startsWith(KEY_PREFIX)) {
            return false;
        }
    }
    return true;
}

// Does the visitor get the card (spec web-client, «First visit card»)? Without a storage it would show each time
export function showsFirstVisitCard(
    storage: Storage | null,
    { pathname, hash }: Pick<Location, 'pathname' | 'hash'>,
): boolean {
    if (!storage || !isNewBrowser(storage)) {
        return false;
    }
    // a visitor with a track link came to see the track
    return shortLinkKey(pathname) === null && ![...parseHash(hash).keys()].some(isTrackParam);
}
