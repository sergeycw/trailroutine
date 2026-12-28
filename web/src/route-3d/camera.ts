import type { LatLng } from '@/tracks/model';
import { heightAt, mercator, metersPerWorld, type Relief } from './relief';

// The place of the camera for a 3D view of a route (design route-3d-view, «Camera»): pure functions of the line and the
// relief, without a map.

// the terrain is higher than in life: from this far the real one looks flat
export const EXAGGERATION = 1.4;
// the vertical field of view of MapLibre, rad
const FIELD_OF_VIEW = 0.6435011087932844;

export interface RouteView {
    // the camera and the place that it looks at; the altitudes are m, with EXAGGERATION
    from: LatLng & { altitude: number };
    to: LatLng & { altitude: number };
    // degrees: bearing from the north, pitch from the vertical
    bearing: number;
    pitch: number;
    // the part of the route that the terrain does not hide, 0–1
    visible: number;
    score: number;
}

const BEARINGS = 24;
const PITCHES = [72, 66, 58, 50];
// the parts of the half of the picture for the route: less at the top (the mountains behind it) than at the bottom
const SIDE = 0.82;
const TOP = 0.5;
const BOTTOM = 0.78;
// closer than this the pixels of the imagery (10 m) are in sight
const MIN_DISTANCE_M = 3500;
// the camera is higher than the terrain below it, m
const CLEARANCE_M = 150;
const SAMPLES = 120;
const RAY_STEPS = 96;
// a line on a slope is not hidden by the relief cells next to it, m
const LIFT_M = 20;

interface Point {
    east: number;
    north: number;
    up: number;
}

const dot = (a: Point, b: Point) => a.east * b.east + a.north * b.north + a.up * b.up;
const largest = (points: readonly Point[], value: (point: Point) => number) =>
    points.reduce((max, point) => Math.max(max, value(point)), Number.NEGATIVE_INFINITY);

// Points at equal steps along the segments
export function samplePoints(segments: readonly (readonly LatLng[])[], count = SAMPLES): LatLng[] {
    const legs = segments.flatMap((line) => line.slice(1).map((point, index) => [line[index], point] as const));
    const lengths = legs.map(([a, b]) =>
        Math.hypot(b.lat - a.lat, (b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180)),
    );
    const step = lengths.reduce((sum, length) => sum + length, 0) / (count - 1);
    if (!(step > 0)) {
        return [];
    }
    const points: LatLng[] = [];
    let walked = 0;
    legs.forEach(([a, b], index) => {
        while (points.length * step <= walked + lengths[index] && lengths[index] > 0) {
            const part = (points.length * step - walked) / lengths[index];
            points.push({ lat: a.lat + (b.lat - a.lat) * part, lng: a.lng + (b.lng - a.lng) * part });
        }
        walked += lengths[index];
    });
    return points;
}

export function chooseView(samples: readonly LatLng[], relief: Relief, aspect: number): RouteView | null {
    const origin = mercator(samples[Math.floor(samples.length / 2)]);
    const scale = metersPerWorld(samples[Math.floor(samples.length / 2)].lat);
    const ground = (east: number, north: number) =>
        heightAt(relief, origin.x + east / scale, origin.y - north / scale) * EXAGGERATION;
    const line = samples.map((sample): Point => {
        const { x, y } = mercator(sample);
        const east = (x - origin.x) * scale;
        const north = (origin.y - y) * scale;
        return { east, north, up: ground(east, north) };
    });
    // the sun of the imagery is in the south in the northern hemisphere and in the north in the southern one: with
    // the sun behind the camera, the slopes in the picture are light
    const lit = samples[0].lat < 0 ? 180 : 0;

    const views: RouteView[] = [];
    for (let index = 0; index < BEARINGS; index++) {
        const bearing = (index * 360) / BEARINGS;
        for (const pitch of PITCHES) {
            const { camera, forward, distance, fill } = frame(line, bearing, pitch, aspect);
            if (camera.up < ground(camera.east, camera.north) + CLEARANCE_M) {
                continue;
            }
            const visible = line.filter((point) => sees(camera, point, ground)).length / line.length;
            const sun = Math.cos(((bearing - lit) * Math.PI) / 180);
            const low = (pitch - 50) / 22;
            views.push({
                from: toLatLng(camera, origin, scale),
                to: toLatLng(
                    {
                        east: camera.east + forward.east * distance,
                        north: camera.north + forward.north * distance,
                        up: camera.up + forward.up * distance,
                    },
                    origin,
                    scale,
                ),
                bearing,
                pitch,
                visible,
                score: visible + 0.25 * fill + 0.08 * sun + 0.2 * low,
            });
        }
    }
    return views.reduce<RouteView | null>((best, view) => (best && best.score >= view.score ? best : view), null);
}

// The nearest camera with this direction that has the whole line in its part of the picture. Each edge of the picture
// is a plane, so the answer is exact, without a search.
function frame(line: readonly Point[], bearing: number, pitch: number, aspect: number) {
    const b = (bearing * Math.PI) / 180;
    const p = (pitch * Math.PI) / 180;
    const forward: Point = { east: Math.sin(b) * Math.sin(p), north: Math.cos(b) * Math.sin(p), up: -Math.cos(p) };
    const right: Point = { east: Math.cos(b), north: -Math.sin(b), up: 0 };
    const up: Point = { east: Math.sin(b) * Math.cos(p), north: Math.cos(b) * Math.cos(p), up: Math.sin(p) };
    const tan = Math.tan(FIELD_OF_VIEW / 2);
    const side = tan * aspect * SIDE;
    const top = tan * TOP;
    const bottom = tan * BOTTOM;
    const toRight = largest(line, (point) => dot(point, right) - side * dot(point, forward));
    const toLeft = largest(line, (point) => -dot(point, right) - side * dot(point, forward));
    const toTop = largest(line, (point) => dot(point, up) - top * dot(point, forward));
    const toBottom = largest(line, (point) => -dot(point, up) - bottom * dot(point, forward));
    const nearest = -largest(line, (point) => -dot(point, forward));
    const wide = -(toRight + toLeft) / (2 * side);
    const high = -(toTop + toBottom) / (top + bottom);
    const alongForward = Math.min(wide, high, nearest - MIN_DISTANCE_M);
    const alongRight = (toRight - toLeft) / 2;
    const alongUp = (toTop + top * alongForward - (toBottom + bottom * alongForward)) / 2;
    const camera: Point = {
        east: forward.east * alongForward + right.east * alongRight + up.east * alongUp,
        north: forward.north * alongForward + right.north * alongRight + up.north * alongUp,
        up: forward.up * alongForward + right.up * alongRight + up.up * alongUp,
    };
    const across = line.map((point) => (dot(point, right) - alongRight) / (dot(point, forward) - alongForward));
    const tall = line.map((point) => (dot(point, up) - alongUp) / (dot(point, forward) - alongForward));
    const width = (Math.max(...across) - Math.min(...across)) / (2 * side);
    const height = (Math.max(...tall) - Math.min(...tall)) / (top + bottom);
    const distance = line.reduce((sum, point) => sum + dot(point, forward) - alongForward, 0) / line.length;
    return { camera, forward, distance, fill: width * height };
}

function sees(camera: Point, point: Point, ground: (east: number, north: number) => number): boolean {
    for (let step = 1; step < RAY_STEPS; step++) {
        // the steps are short near the point and long near the camera: the slope next to the line hides it most often
        const part = (step / RAY_STEPS) ** 2;
        const height = ground(
            point.east + (camera.east - point.east) * part,
            point.north + (camera.north - point.north) * part,
        );
        if (height > point.up + LIFT_M + (camera.up - point.up) * part) {
            return false;
        }
    }
    return true;
}

function toLatLng(point: Point, origin: { x: number; y: number }, scale: number) {
    const x = origin.x + point.east / scale;
    const y = origin.y - point.north / scale;
    return {
        lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
        lng: (x - 0.5) * 360,
        altitude: point.up,
    };
}
