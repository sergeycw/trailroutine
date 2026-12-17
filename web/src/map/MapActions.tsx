import { ChevronUpIcon, MountainIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useElevationProfile } from '@/elevation/context';
import { ImageryDateButton } from '@/layers/ImageryDate';
import { useAppStore } from '@/state/context';
import type { AppState } from '@/state/store';

// The elevation profile button at the bottom center (three zones, design layout-three-zones): it opens the profile of
// the edited track. While that profile is open, the panel header is in its place (ElevationProfile, design
// profile-cleanup). The button has no numbers: the length and the ascent are in the editor row, and one length is
// enough on the screen. It is above the bottom panels (--bottom-inset), the toasts are above it.

const hasLines = (segments: readonly (readonly unknown[])[]) => segments.some((segment) => segment.length > 1);

// The track of the button: the edited track, if it has lines and its profile is not open. A track at rest opens its
// profile from its card and from its menu, the ruler has no profile (owner 2026-12-14, design modes-and-ruler)
function profileTrackId(state: AppState): string | null {
    if (state.routeEdit?.ruler) {
        return null;
    }
    const track = state.tracks.find((item) => item.id === state.routeEdit?.trackId);
    return track && hasLines(track.segments) && state.profile?.trackId !== track.id ? track.id : null;
}

function ProfileButton() {
    const profile = useElevationProfile();
    const trackId = useAppStore(profileTrackId);
    if (!trackId) {
        return null;
    }
    return (
        <button
            type="button"
            className="glass pointer-events-auto flex h-(--map-button) shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 font-medium text-sm transition-colors hover:bg-white [&_svg]:size-4 [&_svg]:shrink-0"
            onClick={() => profile.open(trackId)}
        >
            <MountainIcon aria-hidden="true" />
            Elevation profile
            <ChevronUpIcon className="opacity-60" aria-hidden="true" />
        </button>
    );
}

// fetch is the network for imagery dates (the HLS granule list of NASA CMR): browser tests give their own, as for TopBar
export function MapActions({ fetch }: { fetch: typeof window.fetch }) {
    const shown = useAppStore(
        (state) => profileTrackId(state) !== null || state.layers.get(state.selection.base)?.dated === true,
    );
    // the expanded attribution with the scale bar at the bottom left goes above the buttons while they are present
    // (index.css): a long attribution of several layers reaches the window center
    useEffect(() => {
        if (!shown) {
            return;
        }
        const root = document.documentElement;
        root.style.setProperty('--profile-button-inset', '3.25rem');
        return () => {
            root.style.removeProperty('--profile-button-inset');
        };
    }, [shown]);
    return (
        <div
            className="pointer-events-none absolute right-3 bottom-[calc(var(--bottom-inset)+0.75rem)] left-3 z-10 flex justify-center gap-2"
            data-testid="map-actions"
        >
            <ImageryDateButton fetch={fetch} />
            <ProfileButton />
        </div>
    );
}
