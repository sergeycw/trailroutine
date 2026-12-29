import { useEffect, useSyncExternalStore } from 'react';

// Up to this width the page is a sheet under the map. A phone on its side has no height for a sheet: it gets the
// panel on the left.
const SHEET = '(max-width: 639px)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(SHEET);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

export const isSheet = () => window.matchMedia(SHEET).matches;

export const useSheet = () => useSyncExternalStore(subscribe, isSheet);

// the width of the panel on the left; pageWidth has the same numbers for the fit of the map
export const PAGE_WIDTH = 'clamp(360px, 32vw, 440px)';
const pageWidth = () => Math.min(440, Math.max(360, window.innerWidth * 0.32));

// the gap between the page and the edges of the window, px: top-3, left-3 and bottom-3 in the classes
export const PAGE_GAP = 12;

// the part of the window under the sheet in its usual position with the gap below it, also in SHEET_HEIGHTS of
// PageSheet.tsx
export const HALF_SHEET = 0.62;

// The room that a fit of the map keeps free: the line must be in the part of the map that the page does not cover. On
// the right is the column of the map buttons, on a phone only the round button of the full map. MapLibre does not fit
// into a negative room, so a narrow window has smaller margins.
export function fitPadding(cover: 'none' | 'card' | 'page' | 'full-map') {
    // on a phone the card of the track is at the bottom of the map (TrackCard.tsx)
    if (cover === 'card' && isSheet()) {
        return { top: 72, left: 40, right: 64, bottom: 180 };
    }
    if (cover === 'none' || cover === 'card') {
        return 40;
    }
    if (isSheet()) {
        return cover === 'full-map'
            ? { top: 72, left: 32, right: 72, bottom: 240 }
            : { top: 56, left: 48, right: 48, bottom: window.innerHeight * HALF_SHEET + 28 };
    }
    const height = Math.min(60, window.innerHeight / 8);
    return { top: height, left: PAGE_GAP + pageWidth() + 40, right: 84, bottom: height };
}

// a CSS variable of the document while the component is on the screen: the map controls read it (index.css)
export function useRootVariable(name: string, value: string) {
    useEffect(() => {
        const root = document.documentElement;
        root.style.setProperty(name, value);
        return () => {
            root.style.removeProperty(name);
        };
    }, [name, value]);
}
