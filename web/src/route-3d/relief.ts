import { terrariumHeights } from '@/layers/shade/shader';
import type { LatLng } from '@/tracks/model';

// The heights around a route (design route-3d-view, «Relief first»): the flat test and the camera come from them before
// there is a map, and the map draws its terrain from the same heights.

// the pixels of a Mapterhorn tile side
const TILE = 512;
const MAX_ZOOM = 12;
const EQUATOR_M = 40_075_016.686;

// The part of the relief to load: margin is in lengths of the route
export interface Area {
    margin: number;
    minMarginM: number;
    maxTiles: number;
    // from here down the zoom does not get smaller for maxTiles: where the corners of large tiles meet, only the tile
    // of the whole world covers the area alone
    minZoom: number;
}

// the route, the camera (it stands about one length away) and the mountains between them
export const NEAR: Area = { margin: 1, minMarginM: 4000, maxTiles: 4, minZoom: 0 };
// the mountains up to the haze at the horizon
export const far = (near: Relief): Area => ({
    margin: 6,
    minMarginM: 40_000,
    maxTiles: 2,
    minZoom: Math.max(0, near.zoom - 4),
});

export interface Relief {
    zoom: number;
    // the place of the first cell and the size of a cell, in world sizes of Web Mercator (0–1 from the north-west)
    left: number;
    top: number;
    cell: number;
    width: number;
    height: number;
    // m, rows from north to south
    heights: Float32Array;
}

export function mercator({ lat, lng }: LatLng): { x: number; y: number } {
    const sin = Math.sin((lat * Math.PI) / 180);
    return { x: lng / 360 + 0.5, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
}

export function metersPerWorld(lat: number): number {
    return EQUATOR_M * Math.cos((lat * Math.PI) / 180);
}

function covers(relief: Relief, x: number, y: number): boolean {
    return (
        x >= relief.left &&
        y >= relief.top &&
        x < relief.left + relief.width * relief.cell &&
        y < relief.top + relief.height * relief.cell
    );
}

// Between the centers of the cells the height is linear; outside the relief it is the height of the nearest edge, so
// the terrain has no cliff there
export function heightAt(relief: Relief, x: number, y: number): number {
    const { heights, width, height } = relief;
    const column = Math.min(width - 1, Math.max(0, (x - relief.left) / relief.cell - 0.5));
    const row = Math.min(height - 1, Math.max(0, (y - relief.top) / relief.cell - 0.5));
    const left = Math.min(width - 2, Math.floor(column));
    const top = Math.min(height - 2, Math.floor(row));
    const at = top * width + left;
    const dx = column - left;
    const north = heights[at] + (heights[at + 1] - heights[at]) * dx;
    const south = heights[at + width] + (heights[at + width + 1] - heights[at + width]) * dx;
    return north + (south - north) * (row - top);
}

export interface Tiles {
    zoom: number;
    left: number;
    top: number;
    columns: number;
    rows: number;
}

// The tiles of the largest zoom that cover the area
export function tilesAround(line: readonly LatLng[], { margin, minMarginM, maxTiles, minZoom }: Area): Tiles {
    const points = line.map(mercator);
    const west = points.reduce((min, { x }) => Math.min(min, x), Number.POSITIVE_INFINITY);
    const east = points.reduce((max, { x }) => Math.max(max, x), Number.NEGATIVE_INFINITY);
    const north = points.reduce((min, { y }) => Math.min(min, y), Number.POSITIVE_INFINITY);
    const south = points.reduce((max, { y }) => Math.max(max, y), Number.NEGATIVE_INFINITY);
    const around = Math.max(Math.max(east - west, south - north) * margin, minMarginM / metersPerWorld(line[0].lat));
    for (let zoom = MAX_ZOOM; ; zoom--) {
        const count = 2 ** zoom;
        const left = Math.floor((west - around) * count);
        const top = Math.max(0, Math.floor((north - around) * count));
        const columns = Math.floor((east + around) * count) - left + 1;
        const rows = Math.min(count - 1, Math.floor((south + around) * count)) - top + 1;
        if (columns * rows <= maxTiles || zoom <= minZoom) {
            return { zoom, left, top, columns, rows };
        }
    }
}

export type LoadHeights = (z: number, x: number, y: number) => Promise<Float32Array>;

export async function loadRelief(line: readonly LatLng[], area: Area, load: LoadHeights): Promise<Relief> {
    const { zoom, left, top, columns, rows } = tilesAround(line, area);
    const count = 2 ** zoom;
    const width = columns * TILE;
    const heights = new Float32Array(width * rows * TILE);
    await Promise.all(
        Array.from({ length: columns * rows }, async (_, index) => {
            const column = index % columns;
            const row = Math.floor(index / columns);
            // a route at 180° has tiles from both sides of it
            const tile = await load(zoom, (((left + column) % count) + count) % count, top + row);
            for (let y = 0; y < TILE; y++) {
                heights.set(tile.subarray(y * TILE, (y + 1) * TILE), (row * TILE + y) * width + column * TILE);
            }
        }),
    );
    return {
        zoom,
        left: left / count,
        top: top / count,
        cell: 1 / (count * TILE),
        width,
        height: rows * TILE,
        heights,
    };
}

// Terrarium heights of one tile. Mapterhorn has no tiles for a part of the sea (404): there the height is 0
export function tileHeights(template: string, signal: AbortSignal, fetchTile: typeof fetch): LoadHeights {
    return async (z, x, y) => {
        const url = template.replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
        const response = await fetchTile(url, { signal });
        if (response.status === 404) {
            return new Float32Array(TILE * TILE);
        }
        if (!response.ok) {
            throw new Error(`relief tile: ${response.status}`);
        }
        // the colors are heights: the browser must not convert or mix them
        const image = await createImageBitmap(await response.blob(), {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
        });
        const canvas = document.createElement('canvas');
        canvas.width = TILE;
        canvas.height = TILE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
            throw new Error('no 2d canvas');
        }
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, TILE, TILE);
        image.close();
        return terrariumHeights(context.getImageData(0, 0, TILE, TILE).data);
    };
}

// The pixels of a relief tile for the map. MapLibre itself would load up to 25 tiles (4 MB) for one view, half of them
// for the horizon; its mesh has 128 cells on a tile side, so more pixels than here are not in the picture.
export const MESH_TILE = 256;

export function terrariumTile(
    near: Relief,
    far: Relief,
    z: number,
    x: number,
    y: number,
): Uint8ClampedArray<ArrayBuffer> {
    const pixels = new Uint8ClampedArray(MESH_TILE * MESH_TILE * 4);
    const count = 2 ** z;
    // the relief of a route at 180° goes out of the world 0–1, a tile does not
    const world = Math.round(near.left + (near.width * near.cell) / 2 - (x + 0.5) / count);
    for (let row = 0; row < MESH_TILE; row++) {
        for (let column = 0; column < MESH_TILE; column++) {
            const east = world + (x + (column + 0.5) / MESH_TILE) / count;
            const south = (y + (row + 0.5) / MESH_TILE) / count;
            const height = 32_768 + heightAt(covers(near, east, south) ? near : far, east, south);
            const at = (row * MESH_TILE + column) * 4;
            pixels[at] = Math.floor(height / 256);
            pixels[at + 1] = Math.floor(height) % 256;
            pixels[at + 2] = Math.floor((height % 1) * 256);
            pixels[at + 3] = 255;
        }
    }
    return pixels;
}

// around the points of the route, m
const AROUND_M = 2000;
const MIN_RISE_M = 250;
const MIN_SLOPE = 0.015;

// In 3D a flat route is a map from the side: the picture adds nothing (design route-3d-view, «Flat routes», has the
// numbers of real routes). The relief is around the line and not only on it: a valley floor under cliffs is not flat.
export function isFlat(samples: readonly LatLng[], relief: Relief): boolean {
    const scale = metersPerWorld(samples[0].lat);
    const points = samples.map(mercator);
    const heights: number[] = [];
    for (const { x, y } of points) {
        for (let turn = 0; turn < 16; turn++) {
            for (const part of [0, 0.33, 0.66, 1]) {
                const radius = (AROUND_M * part) / scale;
                const angle = (turn * Math.PI) / 8;
                heights.push(heightAt(relief, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius));
            }
        }
    }
    heights.sort((a, b) => a - b);
    // a single tower or a wrong cell must not make a mountain
    const rise = heights[Math.floor(heights.length * 0.98)] - heights[Math.floor(heights.length * 0.02)];
    const xs = points.map(({ x }) => x);
    const ys = points.map(({ y }) => y);
    const extent = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * scale;
    return rise < MIN_RISE_M || rise < extent * MIN_SLOPE;
}
