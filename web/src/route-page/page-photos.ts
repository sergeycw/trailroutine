import { PHOTOS_MIN } from '@/shared-route/photo-search';
import { useAppStore } from '@/state/context';
import type { Track } from '@/tracks/model';

// One or two photos show single places, not the route: a 3D view follows them. Not PHOTOS_MIN, which decides if the found
// photos are good enough to show (design route-3d-view)
const PHOTOS_ENOUGH = 3;

// The photos of a route on its page and in the dialog «Share route», so the author sees what the reader sees. few: the
// search is over, and the page has a place for a 3D view
export function usePagePhotos(track: Track) {
    const found = useAppStore((state) => (state.foundPhotos?.trackId === track.id ? state.foundPhotos : null));
    if (track.photos) {
        return { photos: track.photos, searching: false, few: track.photos.length < PHOTOS_ENOUGH };
    }
    const enough = found !== null && found.photos.length >= PHOTOS_MIN;
    return {
        photos: enough ? found.photos : [],
        searching: found?.searching === true,
        few: found?.searching === false && found.photos.length < PHOTOS_ENOUGH,
    };
}
