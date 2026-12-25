import { config } from '@/config';

// The way to Google and back (design add-saved-routes-interface, «Google with a full redirect»). The page leaves, so
// what the person wanted waits in sessionStorage: it belongs to the tab and goes away with it.

const MARKER_KEY = 'nakarte-web:sign-in';
// an older marker is from a sign-in that the person left
const MARKER_LIFE = 60 * 60 * 1000;

// What to do after the sign-in. A save keeps the track as its string: the track ids are different after a reload
export type ReturnPurpose = { kind: 'save'; nktk: string; asNew: boolean } | { kind: 'list' } | { kind: 'close' };

interface Marker {
    at: number;
    hash: string;
    purpose: ReturnPurpose;
}

export interface SignInReturn {
    // the code from ?error=; the text is from an address that anyone can write, so only known codes have a message
    error: string | null;
    // null: there was no sign-in in this tab
    purpose: ReturnPurpose | null;
}

export function writeMarker(storage: Storage | null, hash: string, purpose: ReturnPurpose, now = Date.now()) {
    const write = (value: ReturnPurpose) =>
        storage?.setItem(MARKER_KEY, JSON.stringify({ at: now, hash, purpose: value } satisfies Marker));
    try {
        write(purpose);
    } catch {
        // A very large track does not fit in the quota. The sign-in still works; the track is in the autosave, and
        // the person presses the bookmark again
        try {
            write({ kind: 'list' });
        } catch {
            // the storage does not work at all: the return is an ordinary start of the app
        }
    }
}

export function clearMarker(storage: Storage | null) {
    try {
        storage?.removeItem(MARKER_KEY);
    } catch {
        // no storage, no marker
    }
}

function isPurpose(value: unknown): value is ReturnPurpose {
    const purpose = value as { kind?: unknown; nktk?: unknown } | null | undefined;
    if (purpose?.kind === 'save') {
        return typeof purpose.nktk === 'string';
    }
    return purpose?.kind === 'list' || purpose?.kind === 'close';
}

function takeMarker(storage: Storage | null, now: number): Marker | null {
    let marker: Partial<Marker> | null = null;
    try {
        marker = JSON.parse(storage?.getItem(MARKER_KEY) ?? 'null');
    } catch {
        // no storage or a broken record
    }
    clearMarker(storage);
    const fresh = typeof marker?.at === 'number' && now - marker.at < MARKER_LIFE;
    return fresh && typeof marker?.hash === 'string' && isPurpose(marker.purpose) ? (marker as Marker) : null;
}

// The page to which Google returns: without a hash, because the hash has the position of the map and the service and
// Google do not need it; the marker brings it back
export const returnUrl = `${config.siteOrigin}/`;

// Before the render: the store reads the hash when the app starts. null means that this is an ordinary start
export function takeSignInReturn(
    location: Pick<Location, 'pathname' | 'search' | 'hash'>,
    history: Pick<History, 'replaceState'>,
    storage: Storage | null,
    now = Date.now(),
): SignInReturn | null {
    const params = new URLSearchParams(location.search);
    const error = params.get('error');
    const marker = takeMarker(storage, now);
    if (error === null && !marker) {
        return null;
    }
    params.delete('error');
    params.delete('error_description');
    const search = params.size > 0 ? `?${params}` : '';
    const hash = location.hash.length > 1 ? location.hash : (marker?.hash ?? '');
    history.replaceState(null, '', `${location.pathname}${search}${hash}`);
    return { error, purpose: marker?.purpose ?? null };
}

export function sessionStorageOrNull(): Storage | null {
    try {
        return window.sessionStorage;
    } catch {
        return null;
    }
}
