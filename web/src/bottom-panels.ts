import { useSyncExternalStore } from 'react';
import { sharedTrack } from '@/shared-route/shared';
import { useAppStore } from '@/state/context';

// The place of the two bottom panels, the elevation profile and the Street View panorama. Alone, a panel has the full
// width. Together they stand side by side in a window from 1200 px, and one above the other in a narrower one: the
// stack left about half of the window height to the map (design modes-and-ruler).

// half of 1200 px without the gaps holds the header of the profile in one line
const SIDE_BY_SIDE = '(min-width: 1200px)';

// in a low window (a phone in landscape), not more than 35% of the window height: otherwise the button column on the
// right does not fit above the profile
const PROFILE_HEIGHT = 'min(12rem, 35dvh)';
const PANORAMA_HEIGHT = 'min(45dvh, 28rem)';
// in the stack, the panorama is lower: both panels at full height on a 390×844 phone would leave ≈ 100 px to the map
// (screenshots of 2026-10-09)
const STACKED_PANORAMA_HEIGHT = 'min(30dvh, 20rem)';
// side by side, one height for both: a low profile next to a high panorama would leave a useless step of the map
const SHARED_HEIGHT = 'min(35dvh, 20rem)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(SIDE_BY_SIDE);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

export interface BottomPanels {
    profile: boolean;
    panorama: boolean;
    sideBySide: boolean;
    profileHeight: string;
    panoramaHeight: string;
}

export function useBottomPanels(): BottomPanels {
    const wide = useSyncExternalStore(subscribe, () => window.matchMedia(SIDE_BY_SIDE).matches);
    const profile = useAppStore((state) => state.profile !== null && sharedTrack(state) === null);
    const panorama = useAppStore((state) => state.streetView.enabled && state.streetView.pano !== null);
    const both = profile && panorama;
    if (both && wide) {
        return { profile, panorama, sideBySide: true, profileHeight: SHARED_HEIGHT, panoramaHeight: SHARED_HEIGHT };
    }
    return {
        profile,
        panorama,
        sideBySide: false,
        profileHeight: PROFILE_HEIGHT,
        panoramaHeight: both ? STACKED_PANORAMA_HEIGHT : PANORAMA_HEIGHT,
    };
}
