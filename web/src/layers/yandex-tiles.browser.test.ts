import type { AJAXError, ResourceType } from 'maplibre-gl';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { withYandexTiles, YANDEX_PROTOCOL, yandexProtocol, yandexRows } from './yandex-tiles';

// The tile handler of Yandex Satellite (design add-yandex-layers): a Web Mercator tile from the EPSG:3395 tiles under it

const TILE = 'Tile' as ResourceType;
const SATELLITE = (y: number) => `https://core-sat.maps.yandex.net/tiles?l=sat&x=2556&y=${y}&z=12`;

class HttpError extends Error {
    status: number;
    constructor(status: number) {
        super(String(status));
        this.status = status;
    }
}

async function png(color: string) {
    const canvas = new OffscreenCanvas(256, 256);
    const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
    context.fillStyle = color;
    context.fillRect(0, 0, 256, 256);
    return canvas.convertToBlob({ type: 'image/png' });
}

function load(z: number, y: number, answers: Map<number, () => Promise<Response>>) {
    const requests = vi.fn(async (address: string) => {
        const row = Number(/[?&]y=(\d+)/.exec(address)?.[1]);
        const answer = answers.get(row);
        if (!answer) {
            throw new TypeError('Failed to fetch');
        }
        return answer();
    });
    vi.stubGlobal('fetch', requests);
    const result = yandexProtocol(HttpError as unknown as typeof AJAXError)(
        { url: `${YANDEX_PROTOCOL}://${z}/2556/${y}/${SATELLITE(y)}` },
        new AbortController(),
    );
    return { result, requests };
}

afterEach(() => vi.unstubAllGlobals());

describe('yandexProtocol', () => {
    test('Yandex Satellite in the right place', async () => {
        // tile y 1524 of z 12 starts at about 41.77°N: the Yandex rows under it are 1526 and 1527
        const rows = yandexRows(12, 1524);
        const first = Math.floor(rows[0]);
        expect(first).toBe(1526);
        const answers = new Map([
            [first, async () => new Response(await png('#ff0000'))],
            [first + 1, async () => new Response(await png('#0000ff'))],
        ]);
        const { result, requests } = load(12, 1524, answers);
        const bitmap = await createImageBitmap(new Blob([(await result).data as ArrayBuffer]));
        expect(requests.mock.calls.map(([address]) => address)).toEqual([SATELLITE(first), SATELLITE(first + 1)]);
        const canvas = new OffscreenCanvas(256, 256);
        const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
        context.drawImage(bitmap, 0, 0);
        // the top of the tile is from the first Yandex tile, the bottom from the second
        expect(context.getImageData(128, 4, 1, 1).data[0]).toBeGreaterThan(200);
        expect(context.getImageData(128, 250, 1, 1).data[2]).toBeGreaterThan(200);
    });

    test('Place without Yandex imagery', async () => {
        const rows = yandexRows(12, 1524);
        const first = Math.floor(rows[0]);
        const answers = new Map([
            [first, async () => new Response(await png('#ff0000'))],
            [first + 1, async () => new Response('not found', { status: 404 })],
        ]);
        await expect(load(12, 1524, answers).result).rejects.toMatchObject({ status: 404 });
    });
});

describe('withYandexTiles', () => {
    test('only the satellite tiles go to the handler, with the tile numbers', () => {
        const transform = withYandexTiles();
        expect(transform(SATELLITE(1524), TILE)).toEqual({
            url: `${YANDEX_PROTOCOL}://12/2556/1524/${SATELLITE(1524)}`,
        });
        expect(transform('https://core-renderer-tiles.maps.yandex.net/tiles?l=map&x=1&y=2&z=3', TILE)).toBeUndefined();
    });
});
