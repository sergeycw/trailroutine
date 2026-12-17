import type { AJAXError, ResourceType } from 'maplibre-gl';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SPARSE_PROTOCOL, sparseProtocol, withSparseTiles } from './sparse-tiles';

// The answers of the two servers for a place without imagery, as on 2026-12-17: MapLibre needs a 404 from both

const TILE = 'Tile' as ResourceType;
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/60000/155000';
const BING = 'https://t.ssl.ak.tiles.virtualearth.net/tiles/a120.jpeg?g=15625&n=z&prx=1';

class HttpError extends Error {
    status: number;
    constructor(status: number) {
        super(String(status));
        this.status = status;
    }
}

function load(url: string, answers: Record<string, () => Response>, abort = new AbortController()) {
    const requests = vi.fn(async (address: string) => {
        const answer = answers[address];
        if (!answer) {
            throw new TypeError('Failed to fetch');
        }
        return answer();
    });
    vi.stubGlobal('fetch', requests);
    const result = sparseProtocol(HttpError as unknown as typeof AJAXError)(
        { url: `${SPARSE_PROTOCOL}://${url}` },
        abort,
    );
    return { result, requests };
}

afterEach(() => vi.unstubAllGlobals());

describe('sparseProtocol', () => {
    test('a tile with imagery comes with one request', async () => {
        const { result, requests } = load(BING, { [BING]: () => new Response('jpeg') });
        expect(((await result).data as ArrayBuffer).byteLength).toBe(4);
        expect(requests).toHaveBeenCalledTimes(1);
    });

    test('an empty answer of Bing is a missing tile', async () => {
        const { result } = load(BING, { [BING]: () => new Response(null) });
        await expect(result).rejects.toMatchObject({ status: 404 });
    });

    test('a 404 of ESRI without CORS is a missing tile', async () => {
        const { result } = load(`${ESRI}?blankTile=false`, { [ESRI]: () => new Response('picture') });
        await expect(result).rejects.toMatchObject({ status: 404 });
    });

    test('no network stays an error, not a missing tile', async () => {
        await expect(load(`${ESRI}?blankTile=false`, {}).result).rejects.toMatchObject({ status: 0 });
        await expect(load(BING, {}).result).rejects.toMatchObject({ status: 0 });
    });

    test('an error of the server keeps its status', async () => {
        const { result } = load(BING, { [BING]: () => new Response(null, { status: 503 }) });
        await expect(result).rejects.toMatchObject({ status: 503 });
    });

    test('a dropped tile of ESRI makes no second request', async () => {
        const abort = new AbortController();
        abort.abort();
        const { result, requests } = load(`${ESRI}?blankTile=false`, {}, abort);
        await expect(result).rejects.toThrow('Failed to fetch');
        expect(requests).toHaveBeenCalledTimes(1);
    });
});

describe('withSparseTiles', () => {
    test('only the tiles of ESRI and Bing Satellite go to the handler', () => {
        const transform = withSparseTiles();
        expect(transform(`${ESRI}?blankTile=false`, TILE)).toEqual({
            url: `${SPARSE_PROTOCOL}://${ESRI}?blankTile=false`,
        });
        expect(transform(BING, TILE)).toEqual({ url: `${SPARSE_PROTOCOL}://${BING}` });
        // Ordnance Survey is on the server of Bing too
        expect(transform('https://ecn.t0.tiles.virtualearth.net/tiles/r120?it=G,OS', TILE)).toBeUndefined();
        expect(transform('https://tile.openstreetmap.org/1/0/0.png', TILE)).toBeUndefined();
    });
});
