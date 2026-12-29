import { useAppStore } from '@/state/context';
import type { AppState, LinkPage } from '@/state/store';
import { pageTrackId } from '@/state/store';
import type { Track } from '@/tracks/model';

// The page of one route (design route-page): which route is on the screen.

export type ShownPage = { track: Track } | LinkPage;

// An edit of the line and the point tool use the whole map: the page goes away, and their end closes it
export function isPageHidden(state: Pick<AppState, 'routeEdit' | 'pointTool'>): boolean {
    return state.routeEdit !== null || state.pointTool !== null;
}

export function shownPage(state: AppState): ShownPage | null {
    if (!state.routePage || isPageHidden(state)) {
        return null;
    }
    if (!('trackId' in state.routePage)) {
        return state.routePage;
    }
    const id = pageTrackId(state.routePage);
    const track = state.tracks.find((item) => item.id === id);
    return track ? { track } : null;
}

export function pageTrack(state: AppState): Track | null {
    const page = shownPage(state);
    return page && 'track' in page ? page.track : null;
}

export const usePageTrack = () => useAppStore(pageTrack);
export const usePageShown = () => useAppStore((state) => shownPage(state) !== null);
