import type { AJAXError, ResourceType } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { TerrainTiles } from './contours';
import { mapTileDrawn, outdoorProtocol, WAIT_LIMIT, withOutdoorTiles } from './outdoor-tiles';

// The handler that gives MapLibre the map, the relief and the contour lines of a tile together. The terrain and the
// network are stubs; each test has its own tile, because the module remembers the drawn tiles.

const TILE = 'Tile' as ResourceType;

class HttpError extends Error {
    status: number;
    constructor(status: number) {
        super(String(status));
        this.status = status;
    }
}

function deferred<T>() {
    let resolve: (value: T) => void = () => {};
    let reject: (error: unknown) => void = () => {};
    const promise = new Promise<T>((done, fail) => {
        resolve = done;
        reject = fail;
    });
    return { promise, resolve, reject };
}

function setup() {
    const relief = deferred<{ data: ImageBitmap }>();
    const contours = deferred<{ data: ArrayBuffer }>();
    const terrain = { relief: vi.fn(() => relief.promise), contours: vi.fn(() => contours.promise) };
    const handler = outdoorProtocol(terrain as TerrainTiles, HttpError as unknown as typeof AJAXError);
    const abort = new AbortController();
    // the state of a request: what MapLibre has at this moment
    const request = (url: string) => {
        const state: { done: boolean; error?: { status?: number } } = { done: false };
        handler({ url }, abort).then(
            () => {
                state.done = true;
            },
            (error) => {
                state.error = error;
            },
        );
        return state;
    };
    return {
        terrain,
        abort,
        request,
        comeRelief: () => relief.resolve({ data: {} as ImageBitmap }),
        comeContours: () => contours.resolve({ data: new ArrayBuffer(1) }),
        fail: () => {
            relief.reject(new Error('503'));
            contours.reject(new Error('503'));
        },
    };
}

const settle = () => vi.advanceTimersByTimeAsync(1);
const mapUrl = (tile: string) => `trailroutine-outdoor://map/${tile}?https://tiles.test/${tile}.pbf`;

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('tile', { headers: { 'Cache-Control': 'max-age=60' } })),
    );
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('Map and terrain appear together', () => {
    test('the map tile waits for its relief and contour lines', async () => {
        const { request, comeRelief, comeContours } = setup();
        const map = request(mapUrl('12/1/1'));
        await settle();
        expect(fetch).toHaveBeenCalledWith('https://tiles.test/12/1/1.pbf', expect.anything());
        comeRelief();
        await settle();
        expect(map.done).toBe(false);
        comeContours();
        await settle();
        expect(map.done).toBe(true);
    });

    test('the relief and the contour lines wait until the map draws the tile', async () => {
        const { request, comeRelief, comeContours } = setup();
        const relief = request('trailroutine-outdoor://relief/12/1/2');
        const contours = request('trailroutine-outdoor://contours/12/1/2');
        comeRelief();
        comeContours();
        await settle();
        expect([relief.done, contours.done]).toEqual([false, false]);
        mapTileDrawn({ z: 12, x: 1, y: 2 });
        await settle();
        expect([relief.done, contours.done]).toEqual([true, true]);
    });

    test('a tile that is already drawn does not hold the relief, a tile that loads again does', async () => {
        const { request, comeRelief, comeContours } = setup();
        comeRelief();
        comeContours();
        mapTileDrawn({ z: 12, x: 1, y: 3 });
        const first = request('trailroutine-outdoor://relief/12/1/3');
        await settle();
        expect(first.done).toBe(true);
        withOutdoorTiles()('https://tiles.openfreemap.org/planet/1/12/1/3.pbf', TILE);
        const second = request('trailroutine-outdoor://relief/12/1/3');
        await settle();
        expect(second.done).toBe(false);
    });

    test('below the first zoom of the contour lines the map waits only for the relief', async () => {
        const { request, terrain, comeRelief } = setup();
        const map = request(mapUrl('9/1/1'));
        comeRelief();
        await settle();
        expect(map.done).toBe(true);
        expect(terrain.contours).not.toHaveBeenCalled();
    });
});

describe('Slow terrain data', () => {
    test('the map comes without the relief after the limit', async () => {
        const { request } = setup();
        const map = request(mapUrl('12/2/1'));
        await vi.advanceTimersByTimeAsync(WAIT_LIMIT - 10);
        expect(map.done).toBe(false);
        await vi.advanceTimersByTimeAsync(20);
        expect(map.done).toBe(true);
    });

    test('a dropped tile does not wait', async () => {
        const { request, comeRelief, comeContours, abort } = setup();
        const relief = request('trailroutine-outdoor://relief/12/2/2');
        comeRelief();
        comeContours();
        await settle();
        expect(relief.done).toBe(false);
        abort.abort();
        await settle();
        expect(relief.done).toBe(true);
    });
});

describe('Terrain data not available', () => {
    test('the map comes at once', async () => {
        const { request, fail } = setup();
        const map = request(mapUrl('12/3/1'));
        fail();
        await settle();
        expect(map.done).toBe(true);
    });
});

describe('OpenFreeMap недоступен', () => {
    test('the error has the status, and the relief does not wait', async () => {
        vi.mocked(fetch).mockResolvedValue(new Response('', { status: 503 }));
        const { request, comeRelief, comeContours } = setup();
        const map = request(mapUrl('12/4/1'));
        const relief = request('trailroutine-outdoor://relief/12/4/1');
        comeRelief();
        comeContours();
        await settle();
        expect(map.error?.status).toBe(503);
        expect(relief.done).toBe(true);
    });

    test('a network error has the status 0', async () => {
        vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
        const { request } = setup();
        const map = request(mapUrl('12/4/2'));
        await settle();
        expect(map.error?.status).toBe(0);
    });
});

describe('withOutdoorTiles', () => {
    const tile = 'https://tiles.openfreemap.org/planet/20261214_190122_pt/12/2554/1509.pbf';

    test('a map tile goes to the handler with its address', () => {
        expect(withOutdoorTiles()(tile, TILE)).toEqual({ url: `trailroutine-outdoor://map/12/2554/1509?${tile}` });
    });

    test('the address from the given transformRequest stays', async () => {
        const url = 'http://localhost/tile.pbf';
        const expected = { url: `trailroutine-outdoor://map/12/2554/1509?${url}` };
        expect(withOutdoorTiles(() => ({ url }))(tile, TILE)).toEqual(expected);
        expect(await withOutdoorTiles(async () => ({ url }))(tile, TILE)).toEqual(expected);
    });

    test('other requests do not change', () => {
        expect(withOutdoorTiles()('https://tiles.openfreemap.org/planet', TILE)).toBeUndefined();
        expect(withOutdoorTiles()('https://tile.openstreetmap.org/1/1/1.png', TILE)).toBeUndefined();
    });
});
