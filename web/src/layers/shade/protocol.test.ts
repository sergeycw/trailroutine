import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { DrawShade, ShadeAnswer, ShadeOrder } from './protocol';

// The moment of the shade is a state of the module: each test takes a new copy of the module.

let protocol: typeof import('./protocol');

beforeEach(async () => {
    vi.resetModules();
    protocol = await import('./protocol');
});

const image = () => ({ close: vi.fn() }) as unknown as ImageBitmap;

class FakeWorker extends EventTarget {
    orders: ShadeOrder[] = [];

    postMessage(order: ShadeOrder) {
        this.orders.push(order);
    }

    answer(data: ShadeAnswer) {
        this.dispatchEvent(new MessageEvent('message', { data }));
    }
}

describe('Tiles of the shade', () => {
    const request = { url: 'trailroutine-shade://12/2554/1511' };

    test('a tile waits for the first moment', async () => {
        const drawn = image();
        const draw = vi.fn<DrawShade>(async () => drawn);
        const abort = new AbortController();
        const answer = protocol.shadeProtocol(draw)(request, abort);
        await Promise.resolve();
        expect(draw).not.toHaveBeenCalled();
        protocol.setShadeMoment(1000);
        expect(await answer).toEqual({ data: drawn });
        expect(draw).toHaveBeenCalledExactlyOnceWith(12, 2554, 1511, 1000, abort.signal);
    });

    test('a tile that left the screen before the first moment is not drawn', async () => {
        const draw = vi.fn<DrawShade>(async () => image());
        const abort = new AbortController();
        const answer = protocol.shadeProtocol(draw)(request, abort);
        abort.abort();
        protocol.setShadeMoment(1000);
        await expect(answer).rejects.toThrow('aborted');
        expect(draw).not.toHaveBeenCalled();
    });
});

describe('Worker of the shade', () => {
    let workers: FakeWorker[];
    let draw: DrawShade;

    beforeEach(() => {
        workers = [];
        draw = protocol.shadeInWorker(() => {
            const worker = new FakeWorker();
            workers.push(worker);
            return worker as unknown as Worker;
        });
    });

    const { signal } = new AbortController();

    test('the worker starts with the first tile, and one worker draws all tiles', async () => {
        expect(workers).toHaveLength(0);
        const first = draw(12, 1, 2, 1000, signal);
        const second = draw(12, 1, 3, 1000, signal);
        expect(workers).toHaveLength(1);
        expect(workers[0].orders).toEqual([
            { id: 0, z: 12, x: 1, y: 2, moment: 1000 },
            { id: 1, z: 12, x: 1, y: 3, moment: 1000 },
        ]);
        const [one, two] = [image(), image()];
        workers[0].answer({ id: 1, image: two });
        workers[0].answer({ id: 0, image: one });
        expect(await first).toBe(one);
        expect(await second).toBe(two);
    });

    test('an error of the worker is an error of its tile', async () => {
        const tile = draw(12, 1, 2, 1000, signal);
        workers[0].answer({ id: 0, error: 'relief tile: 500' });
        await expect(tile).rejects.toThrow('relief tile: 500');
    });

    test('a tile that left the screen is cancelled, and its late image is closed', async () => {
        const abort = new AbortController();
        const tile = draw(12, 1, 2, 1000, abort.signal);
        abort.abort();
        await expect(tile).rejects.toThrow('aborted');
        expect(workers[0].orders.at(-1)).toEqual({ id: 0, cancel: true });
        const late = image();
        workers[0].answer({ id: 0, image: late });
        expect(late.close).toHaveBeenCalledOnce();
    });

    test('after a failed load of the worker, the next tile starts a new one', async () => {
        const tile = draw(12, 1, 2, 1000, signal);
        workers[0].dispatchEvent(new Event('error'));
        await expect(tile).rejects.toThrow('The shade worker failed to load');
        const next = draw(12, 1, 2, 1000, signal);
        expect(workers).toHaveLength(2);
        const drawn = image();
        workers[1].answer({ id: 1, image: drawn });
        expect(await next).toBe(drawn);
    });
});
