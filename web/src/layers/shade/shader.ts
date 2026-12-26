import { HORIZON, sunPosition } from './sun';

// The shade of the mountains in one map tile (design add-mountain-shade-layer): for each cell, a ray goes to the sun
// over the relief, and the cell is dark when the relief is above the ray. The module has no DOM and no network: it works
// in a Web Worker, in browser tests on the main thread and in unit tests in Node.

// The cells of a map tile are the pixels of the relief tile with the same numbers
export const TILE_CELLS = 256;

// Above this height there is almost no land, and a longer shade is on less than a percent of the land: the ray does not
// go farther, otherwise a low sun needs tens of relief tiles for each map tile
const RELIEF_LIMIT_M = 5000;
const REACH_LIMIT_M = 20_000;
// the blur makes the edge of the shade soft: BLUR_STEPS times 3 × 3 cells. The cells around the tile are for the blur,
// so the shade has no seams between the tiles
const BLUR_STEPS = 2;
// the noise of the relief must not shade a flat land
const EYE_M = 2;
// the curvature of the Earth minus the refraction of the light near the ground: distance² × this value
const CURVATURE = 0.87 / (2 * 6_371_000);
const EQUATOR_M = 40_075_016.686;
const NO_RELIEF = Number.NEGATIVE_INFINITY;

const [RED, GREEN, BLUE] = [24, 30, 66];
const SHADE_ALPHA = 112;

// heights of a relief tile, m, TILE_CELLS × TILE_CELLS, rows from north to south
export type LoadRelief = (z: number, x: number, y: number) => Promise<Float32Array>;

export type Pixels = Uint8ClampedArray<ArrayBuffer>;

// The shade of the tile as RGBA pixels, TILE_CELLS × TILE_CELLS
export async function shadeTile(
    load: LoadRelief,
    z: number,
    x: number,
    y: number,
    moment: number,
    signal?: AbortSignal,
): Promise<Pixels> {
    const light = cornerLight(z, x, y, moment);
    if (light.every(([, , up]) => up < Math.sin(HORIZON))) {
        return paint(new Float32Array(TILE_CELLS * TILE_CELLS).fill(1));
    }
    const relief = await loadRelief(load, z, x, y, light);
    signal?.throwIfAborted();
    return paint(blur(castShade(relief, z, y, light)));
}

// The direction to the sun at the corners of the tile (nw, ne, sw, se) as a vector (east, north, up). Neighbor tiles
// have the same corners, and between them the vector is linear, so the shade is continuous over the tile edges.
type Light = [east: number, north: number, up: number];

function cornerLight(z: number, x: number, y: number, moment: number): Light[] {
    return [
        [x, y],
        [x + 1, y],
        [x, y + 1],
        [x + 1, y + 1],
    ].map(([column, row]) => {
        const size = 2 ** z;
        const { altitude, azimuth } = sunPosition(moment, latitude(row / size), (column / size) * 360 - 180);
        const flat = Math.cos(altitude);
        return [Math.sin(azimuth) * flat, Math.cos(azimuth) * flat, Math.sin(altitude)];
    });
}

// Web Mercator: the row as a part of the world, 0 at the north
function latitude(row: number): number {
    return (Math.atan(Math.sinh(Math.PI * (1 - 2 * row))) * 180) / Math.PI;
}

function metersPerCell(z: number, row: number): number {
    return (EQUATOR_M * Math.cos((latitude(row) * Math.PI) / 180)) / (2 ** z * TILE_CELLS);
}

// A rectangle of relief tiles; left and top: the cell of the rectangle at the corner of the map tile
interface Relief {
    heights: Float32Array;
    width: number;
    height: number;
    left: number;
    top: number;
    max: number;
}

function reach(tangent: number): number {
    return tangent <= RELIEF_LIMIT_M / REACH_LIMIT_M ? REACH_LIMIT_M : RELIEF_LIMIT_M / tangent;
}

async function loadRelief(load: LoadRelief, z: number, x: number, y: number, light: Light[]): Promise<Relief> {
    const meters = metersPerCell(z, (y + 0.5) / 2 ** z);
    const around = BLUR_STEPS + 2;
    const tiles = new Map<string, [number, number]>();
    const tileOf = (cell: number) => Math.floor(cell / TILE_CELLS);
    // the map tile moves to the sun as far as the rays go: it needs every relief tile that it touches on the way
    for (const [east, north, up] of light) {
        const flat = Math.hypot(east, north);
        const cells = reach(up / flat) / meters;
        for (let step = 0; ; step += TILE_CELLS / 4) {
            const distance = Math.min(step, cells);
            const dx = (east / flat) * distance;
            const dy = (-north / flat) * distance;
            const last = TILE_CELLS + around;
            for (let row = tileOf(dy - around); row <= tileOf(dy + last); row++) {
                for (let column = tileOf(dx - around); column <= tileOf(dx + last); column++) {
                    tiles.set(`${column}/${row}`, [column, row]);
                }
            }
            if (step >= cells) {
                break;
            }
        }
    }
    const places = [...tiles.values()].filter(([, row]) => y + row >= 0 && y + row < 2 ** z);
    const columns = places.map(([column]) => column);
    const rows = places.map(([, row]) => row);
    const [west, north] = [Math.min(...columns), Math.min(...rows)];
    const width = (Math.max(...columns) - west + 1) * TILE_CELLS;
    const height = (Math.max(...rows) - north + 1) * TILE_CELLS;
    const heights = new Float32Array(width * height).fill(NO_RELIEF);
    let max = NO_RELIEF;
    await Promise.all(
        places.map(async ([column, row]) => {
            const size = 2 ** z;
            const tile = await load(z, (((x + column) % size) + size) % size, y + row);
            const start = (row - north) * TILE_CELLS * width + (column - west) * TILE_CELLS;
            for (let line = 0; line < TILE_CELLS; line++) {
                heights.set(tile.subarray(line * TILE_CELLS, (line + 1) * TILE_CELLS), start + line * width);
            }
            for (const value of tile) {
                max = Math.max(max, value);
            }
        }),
    );
    return { heights, width, height, left: -west * TILE_CELLS, top: -north * TILE_CELLS, max };
}

// 1 — shade, 0 — sun; BLUR_STEPS cells more than the tile on each side
function castShade(relief: Relief, z: number, y: number, [nw, ne, sw, se]: Light[]): Float32Array {
    const { heights, width, height, left, top, max } = relief;
    const side = TILE_CELLS + 2 * BLUR_STEPS;
    const shade = new Float32Array(side * side);
    const night = Math.sin(HORIZON);
    for (let row = 0; row < side; row++) {
        const cellY = row - BLUR_STEPS;
        const v = (cellY + 0.5) / TILE_CELLS;
        const meters = metersPerCell(z, (y + v) / 2 ** z);
        for (let column = 0; column < side; column++) {
            const cellX = column - BLUR_STEPS;
            const u = (cellX + 0.5) / TILE_CELLS;
            const west = 1 - u;
            const above = 1 - v;
            const up = (nw[2] * west + ne[2] * u) * above + (sw[2] * west + se[2] * u) * v;
            if (up < night) {
                shade[row * side + column] = 1;
                continue;
            }
            const east = (nw[0] * west + ne[0] * u) * above + (sw[0] * west + se[0] * u) * v;
            const north = (nw[1] * west + ne[1] * u) * above + (sw[1] * west + se[1] * u) * v;
            const flat = Math.hypot(east, north);
            // the sun right above the place
            if (flat < 1e-6) {
                continue;
            }
            const stepX = east / flat;
            const stepY = -north / flat;
            const tangent = up / flat;
            const farthest = reach(tangent) / meters;
            const startX = left + cellX;
            const startY = top + cellY;
            const eye = heights[startY * width + startX] + EYE_M;
            // the step grows with the distance: a far mountain is large, and a small detail there does not matter
            for (let distance = 1.4; distance <= farthest; distance += Math.max(1, distance * 0.025)) {
                const away = distance * meters;
                const ray = eye + away * tangent + away * away * CURVATURE;
                if (ray > max) {
                    break;
                }
                const pointX = startX + stepX * distance;
                const pointY = startY + stepY * distance;
                const cornerX = Math.floor(pointX);
                const cornerY = Math.floor(pointY);
                if (cornerX < 0 || cornerY < 0 || cornerX >= width - 1 || cornerY >= height - 1) {
                    break;
                }
                const index = cornerY * width + cornerX;
                const a = pointX - cornerX;
                const b = pointY - cornerY;
                const ground =
                    (heights[index] * (1 - a) + heights[index + 1] * a) * (1 - b) +
                    (heights[index + width] * (1 - a) + heights[index + width + 1] * a) * b;
                if (ground > ray) {
                    shade[row * side + column] = 1;
                    break;
                }
            }
        }
    }
    return shade;
}

// Each step takes one cell from each side, so after the last step the size is the size of the tile
function blur(field: Float32Array): Float32Array {
    let current = field;
    let side = Math.sqrt(field.length);
    for (let step = 0; step < BLUR_STEPS; step++) {
        const inner = side - 2;
        const next = new Float32Array(inner * inner);
        for (let row = 0; row < inner; row++) {
            for (let column = 0; column < inner; column++) {
                let sum = 0;
                for (let line = row; line < row + 3; line++) {
                    const index = line * side + column;
                    sum += current[index] + current[index + 1] + current[index + 2];
                }
                next[row * inner + column] = sum / 9;
            }
        }
        current = next;
        side = inner;
    }
    return current;
}

function paint(shade: Float32Array): Pixels {
    const pixels = new Uint8ClampedArray(shade.length * 4);
    for (let index = 0; index < shade.length; index++) {
        const at = index * 4;
        pixels[at] = RED;
        pixels[at + 1] = GREEN;
        pixels[at + 2] = BLUE;
        pixels[at + 3] = shade[index] * SHADE_ALPHA;
    }
    return pixels;
}

// Terrarium: https://github.com/tilezen/joerd/blob/master/docs/formats.md
export function terrariumHeights(pixels: ArrayLike<number>): Float32Array {
    const heights = new Float32Array(pixels.length / 4);
    for (let index = 0; index < heights.length; index++) {
        const at = index * 4;
        heights[index] = pixels[at] * 256 + pixels[at + 1] + pixels[at + 2] / 256 - 32_768;
    }
    return heights;
}
