import { type LatLng, type Track, trackColor } from '@/tracks/model';

// The legs of the visible tracks that wait for a router response (spec route-editing, «Пунктир на ожидающем отрезке»):
// the waypoints of each leg and the track color. By tracks, not by the editor: «Finish editing» does not cancel the
// request, and the leg waits also outside editing (the same source as tracksRouting in line.ts).

export interface PendingLeg {
    // stable while the leg waits: the track, the segment and the leg index
    key: string;
    from: LatLng;
    to: LatLng;
    color: string;
}

export function pendingLegs(tracks: readonly Track[]): PendingLeg[] {
    const legs: PendingLeg[] = [];
    for (const track of tracks) {
        if (!track.visible) {
            continue;
        }
        track.routes?.forEach((route, segment) => {
            const points = track.segments[segment];
            route?.legs.forEach((leg, index) => {
                const from = points?.[route.waypoints[index]];
                const to = points?.[route.waypoints[index + 1]];
                if (leg.state === 'pending' && from && to) {
                    legs.push({ key: `${track.id}:${segment}:${index}`, from, to, color: trackColor(track.color) });
                }
            });
        });
    }
    return legs;
}
