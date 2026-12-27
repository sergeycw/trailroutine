import { useSyncExternalStore } from 'react';
import { useAppStore } from '@/state/context';
import type { AppState } from '@/state/store';
import type { Track } from '@/tracks/model';

// The route that the panel shows (SharedRoute.tsx): it takes the place of the search row, the track list and the track
// card. While a line or the waypoints are in editing, their row needs this place, and the panel waits.
export function sharedTrack(state: AppState): Track | null {
    if (state.sharedRoute === null || state.routeEdit !== null || state.pointTool !== null) {
        return null;
    }
    return state.tracks.find((track) => track.id === state.sharedRoute && track.visible) ?? null;
}

export const useSharedTrack = () => useAppStore(sharedTrack);

// Up to this width the panel is a sheet at the bottom. A phone on its side has no height for a sheet: it gets the
// panel at the side.
const SHEET = '(max-width: 639px)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(SHEET);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

const isSheet = () => window.matchMedia(SHEET).matches;

export const useSheet = () => useSyncExternalStore(subscribe, isSheet);

// the width of the side panel, also in the class of the panel: w-[min(25rem,50vw)]
const panelWidth = () => Math.min(400, window.innerWidth / 2);

// the part of the window under the sheet in its middle position, also in SHEET_HEIGHTS of SharedRoute.tsx
export const HALF_SHEET = 0.54;

// The room that a fit of the map keeps free: the line must be in the part of the map that the panel does not cover.
// On the right is the column of the map buttons.
export function fitPadding(shown: boolean) {
    if (!shown) {
        return 40;
    }
    if (isSheet()) {
        return { top: 32, left: 32, right: 72, bottom: window.innerHeight * HALF_SHEET + 24 };
    }
    return { top: 60, left: panelWidth() + 52, right: 84, bottom: 60 };
}
