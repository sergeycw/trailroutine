import type { AddProtocolAction, RequestTransformFunction, ResourceType } from 'maplibre-gl';
import { TERRARIUM_TILES } from '@/layers/catalog';
import { reliefTiles } from './relief';
import { shadeTile, TILE_CELLS } from './shader';

// The tiles of the overlay «Mountain shade» (design add-mountain-shade-layer): the shade is calculated in the browser
// from the relief for one moment. The moment is not a part of the tile address: with a new address, MapLibre drops the
// old tiles, and the shade blinks at each move of the slider. So ShadeOnMap sets the moment here and asks the map to
// load the same tiles again.

export type ShadeOrder =
    | { id: number; cancel?: false; z: number; x: number; y: number; moment: number }
    | { id: number; cancel: true };
export type ShadeAnswer = { id: number; image?: ImageBitmap; error?: string };

export type DrawShade = (z: number, x: number, y: number, moment: number, signal: AbortSignal) => Promise<ImageBitmap>;

let moment: number | undefined;
let momentIsSet = () => {};
const firstMoment = new Promise<void>((resolve) => {
    momentIsSet = resolve;
});

export function shadeMoment(): number | undefined {
    return moment;
}

export function setShadeMoment(ms: number) {
    moment = ms;
    momentIsSet();
}

export function shadeProtocol(draw: DrawShade): AddProtocolAction {
    return async (request, { signal }) => {
        const [z, x, y] = request.url.split('/').slice(-3).map(Number);
        // the overlay from the address or from the settings is on the map before the control knows the place and the time
        await firstMoment;
        signal.throwIfAborted();
        return { data: await draw(z, x, y, moment as number, signal) };
    };
}

// new URL(...) directly inside new Worker(...): only in this form Vite finds and builds the worker
const createShadeWorker = () =>
    new Worker(new URL('./shade.worker.ts', import.meta.url), { type: 'module', name: TERRARIUM_TILES });

// The worker starts with the first tile: without the overlay, there is no worker
export function shadeInWorker(createWorker: () => Worker = createShadeWorker): DrawShade {
    let worker: Worker | undefined;
    let nextId = 0;
    const pending = new Map<number, { resolve: (image: ImageBitmap) => void; reject: (error: Error) => void }>();

    function start(): Worker {
        const created = createWorker();
        created.addEventListener('message', ({ data }: MessageEvent<ShadeAnswer>) => {
            const order = pending.get(data.id);
            pending.delete(data.id);
            if (!order) {
                data.image?.close();
                return;
            }
            if (data.image) {
                order.resolve(data.image);
                return;
            }
            order.reject(new Error(data.error));
        });
        // the script of the worker did not load: the next tile tries again with a new worker
        created.addEventListener('error', () => {
            worker = undefined;
            for (const order of pending.values()) {
                order.reject(new Error('The shade worker failed to load'));
            }
            pending.clear();
        });
        return created;
    }

    return (z, x, y, moment, signal) =>
        new Promise((resolve, reject) => {
            worker ??= start();
            const current = worker;
            const id = nextId++;
            pending.set(id, { resolve, reject });
            current.postMessage({ id, z, x, y, moment } satisfies ShadeOrder);
            signal.addEventListener('abort', () => {
                if (pending.delete(id)) {
                    current.postMessage({ id, cancel: true } satisfies ShadeOrder);
                    reject(signal.reason);
                }
            });
        });
}

// Only for browser tests: the relief comes through the transformRequest of the map, as the other tiles do
// (src/test/tiles.ts)
export function shadeOnMainThread(transformRequest: RequestTransformFunction): DrawShade {
    const load = reliefTiles(TERRARIUM_TILES, async (url) =>
        fetch(((await transformRequest(url, 'Tile' as ResourceType)) ?? { url }).url),
    );
    return async (z, x, y, moment, signal) =>
        createImageBitmap(new ImageData(await shadeTile(load, z, x, y, moment, signal), TILE_CELLS, TILE_CELLS));
}
