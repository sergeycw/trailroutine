import type { ShadeAnswer, ShadeOrder } from './protocol';
import { reliefTiles } from './relief';
import { shadeTile, TILE_CELLS } from './shader';

// The shade is calculated here, not on the main thread: 10–30 ms for a tile, a dozen tiles for each move of the slider
// (design add-mountain-shade-layer). The address of the relief comes in the name of the worker, so the catalog of
// layers is not in this bundle.
const load = reliefTiles(self.name);
const running = new Map<number, AbortController>();

// the types of the app are for a page, not for a worker: there postMessage has other parameters
const answer = self.postMessage as (message: ShadeAnswer, transfer?: Transferable[]) => void;

self.addEventListener('message', async ({ data }: MessageEvent<ShadeOrder>) => {
    if (data.cancel) {
        running.get(data.id)?.abort();
        return;
    }
    const { id, z, x, y, moment } = data;
    const controller = new AbortController();
    running.set(id, controller);
    try {
        const pixels = await shadeTile(load, z, x, y, moment, controller.signal);
        const image = await createImageBitmap(new ImageData(pixels, TILE_CELLS, TILE_CELLS));
        answer({ id, image }, [image]);
    } catch (error) {
        answer({ id, error: error instanceof Error ? error.message : String(error) });
    } finally {
        running.delete(id);
    }
});
