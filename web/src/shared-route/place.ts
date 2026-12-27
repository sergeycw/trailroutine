import type { ProfileData } from '@/state/store';
import { distance } from '@/tracks/geometry';
import type { LatLng } from '@/tracks/model';

// The index of the profile point that is nearest to the point, or -1 when the line does not go within the limit, m.
export function nearestOnLine(point: LatLng, data: ProfileData | null, limit: number): number {
    const points = data?.samples?.points ?? [];
    let nearest = -1;
    let least = limit;
    for (let index = 0; index < points.length; index++) {
        const away = distance(point, points[index]);
        if (away <= least) {
            least = away;
            nearest = index;
        }
    }
    return nearest;
}
