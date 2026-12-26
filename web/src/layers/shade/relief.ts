import { type LoadRelief, TILE_CELLS, terrariumHeights } from './shader';

// Decoded tiles in memory: 64 × 256 KB = 16 MB. A new time of the shade uses the same relief again, so a move of the
// slider makes no requests.
const CACHE_TILES = 64;

export type LoadTile = (url: string) => Promise<Response>;

// The heights of Terrarium tiles by the address template, in a worker or on the main thread
export function reliefTiles(template: string, loadTile: LoadTile = (url) => fetch(url)): LoadRelief {
    const cache = new Map<string, Promise<Float32Array>>();
    return (z, x, y) => {
        const url = template.replace('{z}', `${z}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
        const heights = cache.get(url) ?? heightsOf(url, loadTile);
        // the last used tile goes to the end, the tile at the start is the first to go
        cache.delete(url);
        cache.set(url, heights);
        if (cache.size > CACHE_TILES) {
            cache.delete(cache.keys().next().value as string);
        }
        // a failed tile is not remembered: the next request tries again
        heights.catch(() => {
            if (cache.get(url) === heights) {
                cache.delete(url);
            }
        });
        return heights;
    };
}

async function heightsOf(url: string, loadTile: LoadTile): Promise<Float32Array> {
    const response = await loadTile(url);
    if (!response.ok) {
        throw new Error(`Bad response: ${response.status}`);
    }
    // the colors are elevations: the browser must not convert them
    const image = await createImageBitmap(await response.blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
    });
    const context = new OffscreenCanvas(TILE_CELLS, TILE_CELLS).getContext('2d', { willReadFrequently: true });
    if (!context) {
        throw new Error('No 2D canvas');
    }
    context.drawImage(image, 0, 0, TILE_CELLS, TILE_CELLS);
    image.close();
    return terrariumHeights(context.getImageData(0, 0, TILE_CELLS, TILE_CELLS).data);
}
