import { describe, expect, test, vi } from 'vitest';
import type { LatLng } from '@/tracks/model';
import { chooseView, EXAGGERATION, samplePoints } from './camera';
import {
    far,
    heightAt,
    isFlat,
    loadRelief,
    MESH_TILE,
    mercator,
    metersPerWorld,
    NEAR,
    type Relief,
    terrariumTile,
    tilesAround,
} from './relief';

// The choice of the camera and the flat test without a map (spec route-page, «3D view of a route»; design
// route-3d-view). The relief is a function of the place, m from the middle of the route.

const MIDDLE = { lat: 42.4, lng: 45.6 };
const TILE = 512;

const at = (east: number, north: number, middle: LatLng = MIDDLE): LatLng => ({
    lat: middle.lat + north / 111_195,
    lng: middle.lng + east / (111_195 * Math.cos((middle.lat * Math.PI) / 180)),
});

type Height = (east: number, north: number) => number;

const tilesOf =
    (height: Height, middle: LatLng = MIDDLE) =>
    async (z: number, x: number, y: number) => {
        const origin = mercator(middle);
        const scale = metersPerWorld(middle.lat);
        const size = 2 ** z * TILE;
        return Float32Array.from({ length: TILE * TILE }, (_, i) => {
            const east = (x * TILE + (i % TILE) + 0.5) / size - origin.x;
            return height(
                (east - Math.round(east)) * scale,
                (origin.y - (y * TILE + Math.floor(i / TILE) + 0.5) / size) * scale,
            );
        });
    };

// from the west to the east, 6 km
const LINE = [at(-3000, 0), at(-1000, 300), at(1000, -300), at(3000, 0)];
const samples = samplePoints([LINE]);
const near = (height: Height, line = samples) => loadRelief(line, NEAR, tilesOf(height));
const relief: Height = (east, north) => 1500 + 900 * Math.sin(east / 2500) * Math.cos(north / 2500);

// where a point is in the picture: 0 is the middle, 1 is the right or the top edge
function inPicture(view: NonNullable<ReturnType<typeof chooseView>>, point: LatLng, height: number, aspect: number) {
    const scale = metersPerWorld(MIDDLE.lat);
    const vector = (place: LatLng, up: number) => {
        const [a, b] = [mercator(view.from), mercator(place)];
        return [(b.x - a.x) * scale, (a.y - b.y) * scale, up - view.from.altitude];
    };
    const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
    const target = vector(view.to, view.to.altitude);
    const forward = target.map((value) => value / Math.hypot(...target));
    const flat = Math.hypot(forward[0], forward[1]);
    const right = [forward[1] / flat, -forward[0] / flat, 0];
    const up = [(-forward[0] * forward[2]) / flat, (-forward[1] * forward[2]) / flat, flat];
    const to = vector(point, height * EXAGGERATION);
    const tan = Math.tan(0.6435011087932844 / 2);
    return { x: dot(to, right) / dot(to, forward) / tan / aspect, y: dot(to, up) / dot(to, forward) / tan };
}

describe('3D view of a route', () => {
    test('Camera shows the whole route', async () => {
        const heights = await near(relief);
        for (const aspect of [2, 1.7]) {
            const view = chooseView(samples, heights, aspect);
            if (!view) {
                throw new Error('no view');
            }
            for (const point of samples) {
                const { x, y } = mercator(point);
                const place = inPicture(view, point, heightAt(heights, x, y), aspect);
                expect(Math.abs(place.x)).toBeLessThan(0.85);
                expect(place.y).toBeLessThan(0.55);
                expect(place.y).toBeGreaterThan(-0.82);
            }
            const { x, y } = mercator(view.from);
            expect(view.from.altitude).toBeGreaterThan(heightAt(heights, x, y) * EXAGGERATION);
            expect(view.pitch).toBeGreaterThanOrEqual(50);
        }
    });

    test('Mountain next to the route', async () => {
        // a wall 1.5 km from the line: the camera does not stand behind it, also when the sun is there
        const wall =
            (side: number): Height =>
            (_, north) =>
                800 + 2500 * Math.exp(-(((north - side * 1500) / 500) ** 2));
        for (const side of [1, -1]) {
            const view = chooseView(samples, await near(wall(side)), 2);
            expect(view?.visible).toBeGreaterThan(0.95);
            expect(((view?.from.lat ?? 0) - MIDDLE.lat) * 111_195 * side).toBeLessThan(1500);
        }
    });

    test('Flat route', async () => {
        const rise =
            (height: number, length = 2500): Height =>
            (east) =>
                200 + (height / 2) * Math.sin(east / length);
        expect(isFlat(samples, await near(rise(30)))).toBe(true);
        expect(isFlat(samples, await near(rise(200)))).toBe(true);
        expect(isFlat(samples, await near(rise(400)))).toBe(false);
        // 400 m on 60 km: a long route in a wide valley
        const long = samplePoints([[at(-30_000, 0), at(30_000, 0)]]);
        expect(isFlat(long, await near(rise(400), long))).toBe(true);
        // one tower on a plain
        const tower: Height = (east, north) => (Math.hypot(east, north) < 100 ? 600 : 100);
        expect(isFlat(samples, await near(tower))).toBe(true);
    });

    test('Few tiles for the relief', async () => {
        const load = vi.fn(tilesOf(relief));
        const around = await loadRelief(samples, NEAR, load);
        await loadRelief(samples, far(around), load);
        expect(load.mock.calls.length).toBeLessThanOrEqual(6);
        // the corner of four large tiles is on the line: without a limit only the tile of the world has the area alone
        const corner = [at(-500, 0, { lat: 0, lng: 0 }), at(500, 0, { lat: 0, lng: 0 })];
        const small = tilesAround(corner, far({ zoom: tilesAround(corner, NEAR).zoom } as Relief));
        expect(small.zoom).toBeGreaterThan(6);
        expect(small.columns * small.rows).toBeLessThanOrEqual(4);
    });

    test('Route across 180°', async () => {
        const middle = { lat: -16.8, lng: 180 };
        const line = samplePoints([[at(-3000, 0, middle), at(3000, 0, middle)]]);
        const load = vi.fn(tilesOf(relief, middle));
        const heights = await loadRelief(line, NEAR, load);
        const count = 2 ** heights.zoom;
        expect(heights.zoom).toBeGreaterThan(8);
        expect(load.mock.calls.every(([, x]) => x >= 0 && x < count)).toBe(true);
        expect(chooseView(line, heights, 2)).not.toBeNull();
        // the map asks for the tiles of both sides of the world
        const y = Math.floor(mercator(middle).y * count);
        const height = (pixels: Uint8ClampedArray, i: number) => pixels[i] * 256 + pixels[i + 1] - 32_768;
        const row = Math.floor(MESH_TILE / 2) * MESH_TILE;
        const west = terrariumTile(heights, heights, heights.zoom, count - 1, y);
        const east = terrariumTile(heights, heights, heights.zoom, 0, y);
        expect(Math.abs(height(west, (row + MESH_TILE - 1) * 4) - height(east, row * 4))).toBeLessThan(30);
        expect(height(east, (row + 100) * 4)).not.toBe(height(east, row * 4));
    });

    test('Route without a length', () => {
        expect(samplePoints([])).toEqual([]);
        expect(samplePoints([[at(0, 0), at(0, 0)]])).toEqual([]);
        // the space between two segments is not a part of the route
        const parts = samplePoints([
            [at(-3000, 0), at(-2000, 0)],
            [at(2000, 0), at(3000, 0)],
        ]);
        expect(parts.some(({ lng }) => Math.abs(lng - MIDDLE.lng) < 0.02)).toBe(false);
    });
});
