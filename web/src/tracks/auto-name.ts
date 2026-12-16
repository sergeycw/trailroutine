import { distance } from './geometry';
import type { LatLng } from './model';

// The name of a new track from the places at its ends (design live-route-stats): «Omalo → Dochu». Before, each new
// track was «New track»: three routes in the list looked the same, and each file was «New track.gpx».

// the name that «New track» gives; a track that still has it at the end of an edit gets a name from its places
export const NEW_TRACK_NAME = 'New track';

// A named place of the map: a settlement or a peak. reach is the distance in meters at which a track end still
// belongs to the place.
export interface Place extends LatLng {
    name: string;
    reach: number;
}

// a trailhead is often past the last houses of the village; a peak is the end of a track only when the track goes up
// to it
export const SETTLEMENT_REACH = 3000;
export const PEAK_REACH = 500;

// The nearest place that reaches the point, or null
export function nearestPlace(places: readonly Place[], at: LatLng): string | null {
    let best: Place | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const place of places) {
        const meters = distance(place, at);
        if (meters <= place.reach && meters < bestDistance) {
            best = place;
            bestDistance = meters;
        }
    }
    return best?.name ?? null;
}

// «Dec 14»: the interface is in English, so the date does not follow the browser language
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

// «Omalo, points» or «Dec 14, points»: a new track that has only track points (the map menu)
export function pointsName(place: string | null, date: Date): string {
    return `${place ?? DAY.format(date)}, points`;
}

// «Omalo → Dochu» for two places; «Omalo, 8.4 km» for one place or a loop; «Dec 14, 8.4 km» without places. length is
// the formatted length of the track.
export function routeName(start: string | null, finish: string | null, length: string, date: Date): string {
    if (start && finish && start !== finish) {
        return `${start} → ${finish}`;
    }
    return `${start ?? finish ?? DAY.format(date)}, ${length}`;
}
