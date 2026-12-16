import type { AddProtocolAction, RequestTransformFunction, ResourceType } from 'maplibre-gl';

// Contour line tiles (the Ct overlay, design add-contour-lines): the handler of the catalog protocol CONTOUR_PROTOCOL.
// maplibre-contour (BSD-3) loads the Terrarium relief tiles and builds the lines; the app imports the library at the
// first tile, so without the contour lines turned on, its chunk and its worker are not present.

type ContourLib = typeof import('maplibre-contour')['default'];
type DemSource = InstanceType<ContourLib['DemSource']>;

// The step by MapLibre zoom (the m= of the address is 1 more): [intermediate, main], m. A zoom without an entry takes
// the nearest smaller one (GlobalContourTileOptions.thresholds), below the first one there are no lines. The
// calculation is in design add-contour-lines, «Шаг по зуму»
export const CONTOUR_THRESHOLDS: Record<number, [number, number]> = {
    10: [200, 1000],
    11: [100, 500],
    12: [50, 250],
    13: [20, 100],
    14: [10, 50],
};

// the layer and the properties of the vector tile (the library defaults are the same); the style of the lines and the
// labels is in src/layers/style.ts
export const CONTOUR_LAYER = 'contours';
// elevation, m
export const CONTOUR_ELEVATION = 'ele';
// 0 — intermediate, 1 — main: the largest index in the thresholds pair that the elevation is a multiple of
export const CONTOUR_LEVEL = 'level';

// values from the README example of maplibre-contour
const CACHE_SIZE = 100;
const TIMEOUT_MS = 10_000;

type TerrainTile<Data> = (
    z: number,
    x: number,
    y: number,
    abortController: AbortController,
) => Promise<{ data: Data; cacheControl?: string | null; expires?: Date | string | null }>;

// The relief tiles as they are on the server and the contour lines from them: one cache, so a tile that both need loads
// once (the basemap OpenFreeMap Outdoor, outdoor-tiles.ts)
export interface TerrainTiles {
    relief: TerrainTile<ImageBitmap>;
    contours: TerrainTile<ArrayBuffer>;
}

// A Terrarium tile server. overzoom: how many zooms less the relief tile has than the map tile that it is for
export interface TerrainServer {
    url: string;
    maxZoom: number;
    overzoom: number;
}

// transformRequest is only for browser tests: then the library works on the main thread and gets the relief tiles
// through it, as the map gets the other tiles (src/test/tiles.ts). Without it, the library uses its own Web Worker
// (Blob URL), and its fetch goes past the transformRequest of the map.
export function terrainTiles(server: TerrainServer, transformRequest?: RequestTransformFunction): TerrainTiles {
    let source: Promise<{ dem: DemSource; query: string }> | undefined;
    const load = () => {
        // a failed chunk import is not remembered: the next tile tries again
        source ??= createSource(server, transformRequest).catch((error: unknown) => {
            source = undefined;
            throw error;
        });
        return source;
    };
    // the library handlers take z/x/y from //z/x/y, and the step and the other options from the query string: the
    // library itself builds it (contourProtocolUrl), so this code does not repeat its option format
    return {
        relief: async (z, x, y, abortController) => {
            const { dem } = await load();
            const zoom = Math.max(0, Math.min(z - server.overzoom, server.maxZoom));
            const shift = z - zoom;
            const url = `dem://${zoom}/${x >> shift}/${y >> shift}`;
            const { data, ...expiry } = await dem.sharedDemProtocolV4({ url }, abortController);
            return { ...expiry, data: await part(data, x, y, shift) };
        },
        contours: async (z, x, y, abortController) => {
            const { dem, query } = await load();
            return dem.contourProtocolV4({ url: `contour://${z}/${x}/${y}?${query}` }, abortController);
        },
    };
}

export function contourProtocol(terrain: TerrainTiles): AddProtocolAction {
    return (request, abortController) => {
        const [z, x, y] = request.url.split('/').slice(-3).map(Number);
        return terrain.contours(z, x, y, abortController);
    };
}

// The part of a relief tile that a map tile covers, shift zooms deeper. The colors are elevations: the browser must not
// convert them
async function part(tile: ArrayBuffer, x: number, y: number, shift: number) {
    const options = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } as const;
    const image = await createImageBitmap(new Blob([tile]), options);
    if (shift === 0) {
        return image;
    }
    const count = 2 ** shift;
    const side = image.width / count;
    const cut = await createImageBitmap(image, (x % count) * side, (y % count) * side, side, side, options);
    image.close();
    return cut;
}

async function createSource(server: TerrainServer, transformRequest: RequestTransformFunction | undefined) {
    const { default: mlcontour } = await import('maplibre-contour');
    const params = {
        encoding: 'terrarium',
        maxzoom: server.maxZoom,
        cacheSize: CACHE_SIZE,
        timeoutMs: TIMEOUT_MS,
    } as const;
    const dem = new mlcontour.DemSource({ ...params, url: server.url, worker: !transformRequest });
    if (transformRequest) {
        // DemSource does not accept a custom getTile, but LocalDemManager does; manager of DemSource is a public field
        dem.manager = new mlcontour.LocalDemManager({
            ...params,
            demUrlPattern: server.url,
            getTile: async (url: string, abortController: AbortController) => {
                const transformed = (await transformRequest(url, 'Tile' as ResourceType)) ?? { url };
                const response = await fetch(transformed.url, { signal: abortController.signal });
                if (!response.ok) {
                    throw new Error(`Bad response: ${response.status} for ${url}`);
                }
                return { data: await response.blob() };
            },
        });
    }
    const query = dem
        .contourProtocolUrl({
            thresholds: CONTOUR_THRESHOLDS,
            overzoom: server.overzoom,
            contourLayer: CONTOUR_LAYER,
            elevationKey: CONTOUR_ELEVATION,
            levelKey: CONTOUR_LEVEL,
        })
        .split('?')[1];
    return { dem, query };
}
