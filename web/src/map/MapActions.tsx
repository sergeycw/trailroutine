import { ChevronUpIcon, MountainIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useElevationProfile } from '@/elevation/context';
import { SHADE_CODE } from '@/layers/catalog';
import { ImageryDateButton } from '@/layers/ImageryDate';
import { ShadeControl } from '@/layers/shade/ShadeControl';
import { useAppStore } from '@/state/context';
import type { AppState } from '@/state/store';

// The elevation profile button at the bottom center (three zones, design layout-three-zones): it opens the profile of
// the edited track. While that profile is open, the panel header is in its place (ElevationProfile, design
// profile-cleanup). The button has no numbers: the length and the ascent are in the editor row, and one length is
// enough on the screen. It is above the bottom panels (--bottom-inset), the toasts are above it.

const hasLines = (segments: readonly (readonly unknown[])[]) => segments.some((segment) => segment.length > 1);

// The track of the button: the edited track, if it has lines and its profile is not open. A track at rest opens its
// profile on its page and from its menu, the ruler has no profile (owner 2026-12-14, design modes-and-ruler)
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
            className="glass pointer-events-auto flex h-(--map-button) shrink-0 items-center gap-2 rounded-full px-3.5 font-medium text-sm transition-colors hover:bg-white [&_svg]:size-4 [&_svg]:shrink-0"
            onClick={() => profile.open(trackId)}
        >
            <MountainIcon aria-hidden="true" />
            Elevation profile
            <ChevronUpIcon className="opacity-60" aria-hidden="true" />
        </button>
    );
}

const today = () => new Date();

// fetch is the network for imagery dates (the HLS granule list of NASA CMR): browser tests give their own, as for TopBar.
// now is the time of the mountain shade when it is turned on
export function MapActions({ fetch, now = today }: { fetch: typeof window.fetch; now?: () => Date }) {
    const shade = useAppStore((state) => state.selection.overlays.includes(SHADE_CODE));
    const shown = useAppStore(
        (state) => shade || profileTrackId(state) !== null || state.layers.get(state.selection.base)?.dated === true,
    );
    const actions = useRef<HTMLDivElement>(null);
    // the expanded attribution with the scale bar at the bottom left goes above the buttons while they are present
    // (index.css): a long attribution of several layers reaches the window center. The height is measured: the shade
    // control adds a row in a narrow window
    useEffect(() => {
        const element = actions.current;
        if (!shown || !element) {
            return;
        }
        const root = document.documentElement;
        const observer = new ResizeObserver(() => {
            root.style.setProperty('--profile-button-inset', `${element.offsetHeight + 16}px`);
        });
        observer.observe(element);
        return () => {
            observer.disconnect();
            root.style.removeProperty('--profile-button-inset');
        };
    }, [shown]);
    return (
        <div
            ref={actions}
            className="map-actions pointer-events-none absolute right-3 bottom-[calc(var(--bottom-inset)+0.75rem)] left-[calc(var(--page-inset)+0.75rem)] z-10"
            data-testid="map-actions"
        >
            {shade && <ShadeControl now={now} />}
            <div className="flex justify-center gap-2 empty:hidden">
                <ImageryDateButton fetch={fetch} />
                <ProfileButton />
            </div>
        </div>
    );
}
