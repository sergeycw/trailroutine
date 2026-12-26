import { expect, test, vi } from 'vitest';
import { type LoadRelief, type Pixels, shadeTile, TILE_CELLS, terrariumHeights } from './shader';
import { sunPosition } from './sun';

// Kazbegi, zoom 12: one cell is about 28 m
const Z = 12;
const X = 2555;
const Y = 1510;
const LAT = 42.7;
const LNG = 44.6;
const METERS = (40_075_016.686 * Math.cos((LAT * Math.PI) / 180)) / (2 ** Z * TILE_CELLS);
const MORNING = Date.parse('2026-10-01T04:30:00Z');
const NOON = Date.parse('2026-10-01T08:50:00Z');
const NIGHT = Date.parse('2026-10-01T18:00:00Z');

// A flat land with a wall from north to south, 1000 m high and 12 cells wide; column — from the west edge of the tile X
function wall(column: number): LoadRelief {
    return async (_z, x) => {
        const heights = new Float32Array(TILE_CELLS * TILE_CELLS).fill(500);
        for (let index = 0; index < heights.length; index++) {
            const at = (x - X) * TILE_CELLS + (index % TILE_CELLS);
            if (at >= column && at < column + 12) {
                heights[index] = 1500;
            }
        }
        return heights;
    };
}

const alpha = (pixels: Pixels, column: number, row = 128) => pixels[(row * TILE_CELLS + column) * 4 + 3];

// The length of the shade of the wall to the west, cells
function shadeLength(moment: number): number {
    const { altitude, azimuth } = sunPosition(moment, LAT, LNG);
    return ((1000 / Math.tan(altitude)) * Math.sin(azimuth)) / METERS;
}

test('Shade of a mountain', async () => {
    const pixels = await shadeTile(wall(200), Z, X, Y, MORNING);
    const length = shadeLength(MORNING);
    expect(length).toBeGreaterThan(60);
    expect(length).toBeLessThan(180);
    // the land to the west of the wall is dark, along the full length of the shade and not farther
    expect(alpha(pixels, 195)).toBe(112);
    expect(alpha(pixels, Math.round(200 - length * 0.95))).toBe(112);
    expect(alpha(pixels, Math.round(200 - length * 1.05))).toBe(0);
    // the side of the wall that looks at the sun, and the land behind it
    expect(alpha(pixels, 215)).toBe(0);
    expect(alpha(pixels, 240)).toBe(0);
});

test('High sun', async () => {
    // a hill with the slope of 20°, the sun is at 44°
    const hill: LoadRelief = async (_z, x, y) => {
        const heights = new Float32Array(TILE_CELLS * TILE_CELLS);
        for (let index = 0; index < heights.length; index++) {
            const east = (x - X) * TILE_CELLS + (index % TILE_CELLS) - 128;
            const south = (y - Y) * TILE_CELLS + Math.floor(index / TILE_CELLS) - 128;
            heights[index] = Math.max(0, 1500 - Math.hypot(east, south) * METERS * Math.tan((20 * Math.PI) / 180));
        }
        return heights;
    };
    const pixels = await shadeTile(hill, Z, X, Y, NOON);
    expect(pixels.every((value, index) => index % 4 !== 3 || value === 0)).toBe(true);
});

test('Night', async () => {
    const load = vi.fn(wall(200));
    const pixels = await shadeTile(load, Z, X, Y, NIGHT);
    expect(pixels.every((value, index) => index % 4 !== 3 || value === 112)).toBe(true);
    // the night needs no relief
    expect(load).not.toHaveBeenCalled();
});

test('Shade across the edge of a tile', async () => {
    // the wall is in the next tile to the east, 20 cells from the edge
    const relief = wall(TILE_CELLS + 20);
    const [west, east] = await Promise.all([
        shadeTile(relief, Z, X, Y, MORNING),
        shadeTile(relief, Z, X + 1, Y, MORNING),
    ]);
    for (let row = 0; row < TILE_CELLS; row++) {
        expect(alpha(west, TILE_CELLS - 1, row)).toBe(112);
        expect(alpha(east, 0, row)).toBe(112);
    }
    const end = TILE_CELLS + 20 - shadeLength(MORNING);
    expect(alpha(west, Math.round(end + 5))).toBe(112);
    expect(alpha(west, Math.round(end - 5))).toBe(0);
});

test('the shade needs only the relief on the way to the sun', async () => {
    const load = vi.fn(wall(200));
    await shadeTile(load, Z, X, Y, NOON);
    // the sun is in the south: no tiles two rows to the north, and not more than the ring around the tile
    expect(load.mock.calls.length).toBeLessThanOrEqual(9);
    expect(load.mock.calls.every(([, , y]) => y >= Y - 1)).toBe(true);
});

test('the edge of the world: the relief of the other side, no rows past the pole', async () => {
    const load = vi.fn(wall(200));
    await shadeTile(load, 7, 0, 0, Date.parse('2026-06-21T12:00:00Z'));
    expect(load.mock.calls.some(([, x]) => x === 127)).toBe(true);
    expect(load.mock.calls.every(([, x, y]) => x >= 0 && x < 128 && y >= 0)).toBe(true);
});

test('a cancelled tile is not computed', async () => {
    const controller = new AbortController();
    const load: LoadRelief = async (z, x, y) => {
        controller.abort();
        return wall(200)(z, x, y);
    };
    await expect(shadeTile(load, Z, X, Y, MORNING, controller.signal)).rejects.toThrow();
});

test('heights of Terrarium pixels', () => {
    expect([...terrariumHeights([128, 0, 0, 255, 143, 160, 128, 255, 127, 255, 0, 255])]).toEqual([0, 4000.5, -1]);
});
