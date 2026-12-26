import type { AddProtocolAction, AJAXError, RequestParameters, RequestTransformFunction } from 'maplibre-gl';
import { CONTOUR_MIN_ZOOM } from './catalog.ts';
import type { TerrainServer, TerrainTiles } from './contours.ts';

// The tiles of the basemap OpenFreeMap Outdoor: the map, its quiet relief and its quiet contour lines are three MapLibre
// sources from two servers, and the relief server is the slow one. Without this module the map comes first and the
// relief jumps in later (owner 2026-12-16, design relief-with-the-map). The handler gives MapLibre the three parts of
// one tile at the same time. The three sources have one tile grid (terrain.ts), so a part knows its pair by z/x/y.

export const OUTDOOR_PROTOCOL = 'trailroutine-outdoor';

// The map without the relief is better than no map: a part that is ready waits for the others not longer than this, ms
export const WAIT_LIMIT = 3000;

// Mapterhorn (https://mapterhorn.com, open data, no key and no request limit by its FAQ), not the Terrarium tiles of Ct:
// the map waits for the relief, and Mapterhorn is on a CDN. The whole world has tiles up to zoom 12, deeper ones are
// only for some countries (404). Its tiles are 512 px: with a tile of one zoom less, four map tiles share one request
export const OUTDOOR_TERRAIN: TerrainServer = {
    url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
    maxZoom: 12,
    overzoom: 1,
};
export const OUTDOOR_TERRAIN_ATTRIBUTION = '<a href="https://mapterhorn.com/attribution">Terrain: Mapterhorn</a>';

// {z}/{x}/{y} of the parts that the style asks for by itself (terrain.ts)
export const outdoorTiles = (part: 'relief' | 'contours') => `${OUTDOOR_PROTOCOL}://${part}/{z}/{x}/{y}`;

// The map tiles by z/x/y: the relief and the contour lines of a tile wait until the map draws it. MapLibre can ask for
// the relief alone, when the map tile is still in its cache: such a tile is known as drawn, and there is no wait
const mapTiles = new Map<string, MapTile>();

interface MapTile {
    drawn: boolean;
    promise: Promise<void>;
    draw: () => void;
}

function mapTile(key: string) {
    const known = mapTiles.get(key);
    if (known) {
        return known;
    }
    let done = () => {};
    const promise = new Promise<void>((resolve) => {
        done = resolve;
    });
    const tile: MapTile = {
        drawn: false,
        promise,
        draw: () => {
            tile.drawn = true;
            done();
        },
    };
    mapTiles.set(key, tile);
    return tile;
}

// BaseMap: MapLibre parsed the map tile and draws it in the next frame. The data alone are not enough: MapLibre parses a
// vector tile longer than a relief tile, and the relief would be first
export function mapTileDrawn(tile: { z: number; x: number; y: number }) {
    mapTile(`${tile.z}/${tile.x}/${tile.y}`).draw();
}

const VECTOR_TILE = /^https:\/\/tiles\.openfreemap\.org\/.+\/(\d+\/\d+\/\d+)\.pbf$/;

// The address of a map tile is in the TileJSON of OpenFreeMap (it has the build version), so the style cannot name the
// protocol: the request of the tile goes to the handler here. It keeps the address from transformRequest of the tests
export function withOutdoorTiles(transformRequest?: RequestTransformFunction): RequestTransformFunction {
    return (url, resourceType) => {
        const key = VECTOR_TILE.exec(url)?.[1];
        if (!key) {
            return transformRequest?.(url, resourceType);
        }
        // MapLibre loads the tile again: it no longer has the drawn one
        if (mapTiles.get(key)?.drawn) {
            mapTiles.delete(key);
        }
        const address = (request: RequestParameters | undefined) => ({
            url: `${OUTDOOR_PROTOCOL}://map/${key}?${request?.url ?? url}`,
        });
        const request = transformRequest?.(url, resourceType);
        return request instanceof Promise ? request.then(address) : address(request);
    };
}

const REQUEST = /^[^:]+:\/\/(map|relief|contours)\/(\d+)\/(\d+)\/(\d+)(?:\?(.+))?$/;

export function outdoorProtocol(terrain: TerrainTiles, HttpError: typeof AJAXError): AddProtocolAction {
    return async (request, abortController) => {
        const match = REQUEST.exec(request.url);
        if (!match) {
            throw new Error(`Bad tile address: ${request.url}`);
        }
        const [, part, zoom, column, row, address] = match;
        const [z, x, y] = [Number(zoom), Number(column), Number(row)];
        // The terrain handler keeps the tiles, so the three parts of one tile make one request. Each part starts it: the
        // first part does not depend on when MapLibre asks for the others
        const relief = terrain.relief(z, x, y, abortController);
        const contours =
            z < CONTOUR_MIN_ZOOM
                ? Promise.resolve({ data: new ArrayBuffer(0) })
                : terrain.contours(z, x, y, abortController);
        const terrainReady = Promise.allSettled([relief, contours]);

        if (part !== 'map') {
            const response = await (part === 'relief' ? relief : contours);
            const map = mapTile(`${z}/${x}/${y}`).promise;
            await Promise.race([Promise.all([terrainReady, map]), limit(abortController.signal)]);
            return response;
        }
        const response = await loadTile(address, abortController, HttpError).catch((error: unknown) => {
            // a failed map tile must not hold its relief; a dropped one is asked for again
            if (!abortController.signal.aborted) {
                mapTileDrawn({ z, x, y });
            }
            throw error;
        });
        await Promise.race([terrainReady, limit(abortController.signal)]);
        return response;
    };
}

// Ends at WAIT_LIMIT or when MapLibre drops the tile: MapLibre loads 16 images at a time, and a dropped relief tile
// that still waits would hold a place
function limit(signal: AbortSignal) {
    return new Promise<void>((resolve) => {
        if (signal.aborted) {
            resolve();
            return;
        }
        const timer = setTimeout(resolve, WAIT_LIMIT);
        signal.addEventListener(
            'abort',
            () => {
                clearTimeout(timer);
                resolve();
            },
            { once: true },
        );
    });
}

// As the MapLibre loader: the fallback of the basemap reads status of AJAXError (App), 0 is a network error
export async function loadTile(url: string, { signal }: AbortController, HttpError: typeof AJAXError) {
    const response = await fetch(url, { signal }).catch((error: unknown) => {
        if (signal.aborted) {
            throw error;
        }
        throw new HttpError(0, String(error), url, new Blob());
    });
    if (!response.ok) {
        throw new HttpError(response.status, response.statusText, url, await response.blob());
    }
    return {
        data: await response.arrayBuffer(),
        cacheControl: response.headers.get('Cache-Control'),
        expires: response.headers.get('Expires'),
    };
}
