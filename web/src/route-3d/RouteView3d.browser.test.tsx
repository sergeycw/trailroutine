import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from 'vitest-browser-react';
import '@/index.css';
// one hill of 1000 m in Terrarium colors, 64 × 64: each tile of the relief is the same hill
import hill from '@/test/hill.png?url';
import { P } from '@/test/map-events';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { type DrawView, type PlanRouteView, PlanRouteViewContext, type RouteViewPicture } from './context';
import { createPlanRouteView } from './plan';
import { RouteView3d } from './RouteView3d';

// The picture and its block (spec route-page, «3D view of a route»). Test names are scenarios of the spec. The place
// on the page of a route is in route-page/RoutePhotos.browser.test.tsx. Only two tests draw a whole picture: a machine
// of the CI draws it on the CPU for seconds and takes the time from the tests of the other files.

const SEGMENTS = [[P(42.36, 45.63), P(42.38, 45.6), P(42.4, 45.61), P(42.43, 45.57)]];
// the software WebGL of a busy machine needs more than the default second
const SLOW = { timeout: 10_000 };
const COLOR = '#ff00c8';
const FRAME = { color: COLOR, width: 240, height: 120, pixelRatio: 1 };

let tiles: FixtureTiles;

beforeEach(() => {
    tiles = fixtureTiles();
});

afterEach(async () => {
    vi.restoreAllMocks();
    await cleanup();
    expect(tiles.external).toEqual([]);
    expect(document.querySelectorAll('.maplibregl-map')).toHaveLength(0);
});

const reliefTiles = (answer: () => Promise<Response> = () => fetch(hill)) => {
    const requested: string[] = [];
    const fetchTile: typeof fetch = (input) => {
        requested.push(String(input));
        return answer();
    };
    return { requested, plan: createPlanRouteView({ fetch: fetchTile, transformRequest: tiles.transformRequest }) };
};

const show = (plan: PlanRouteView, space = 0) =>
    render(
        <PlanRouteViewContext value={plan}>
            <div data-testid="column" className="flex h-100 w-60 flex-col gap-4 overflow-y-auto">
                <div className="shrink-0" style={{ height: space }} />
                <RouteView3d segments={SEGMENTS} color={COLOR} name="Omalo → Dartlo" className="h-30" />
            </div>
        </PlanRouteViewContext>,
    );
const block = () => page.getByTestId('route-3d');
const later = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

// The block with a drawing that must fail: it goes away without a message
async function expectNoBlock(plan: PlanRouteView) {
    const failed = vi.fn();
    await show(async (segments, signal) => {
        const draw = await plan(segments, signal);
        return async (frame) => {
            try {
                return await (draw as DrawView)(frame);
            } catch (error) {
                failed();
                throw error;
            }
        };
    });
    await expect.poll(() => failed.mock.calls.length, SLOW).toBe(1);
    await expect.poll(() => block().query()).toBeNull();
    expect(page.getByTestId('column').element().textContent).toBe('');
}

describe('3D view of a route', () => {
    test('Picture of the route', async () => {
        const { plan, requested } = reliefTiles();
        const draw = await plan(SEGMENTS, new AbortController().signal);
        const picture = (await draw?.(FRAME)) as RouteViewPicture;
        expect([picture.canvas.width, picture.canvas.height]).toEqual([240, 120]);
        const { data } = (picture.canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, 240, 120);
        let line = 0;
        for (let i = 0; i < data.length; i += 4) {
            line += data[i] > 215 && data[i + 1] < 60 && data[i + 2] > 160 ? 1 : 0;
        }
        expect(line).toBeGreaterThan(300);
        // the map takes the relief from the tiles that are already here, and only the imagery from the network
        expect(requested.length).toBeLessThanOrEqual(8);
        expect(requested.every((url) => url.startsWith('https://tiles.mapterhorn.com/'))).toBe(true);
        expect(tiles.requested.length).toBeGreaterThan(0);
        expect(tiles.requested.every((url) => url.includes('s2cloudless'))).toBe(true);
        expect(picture.attribution).toMatch(/EOxCloudless .* Copernicus Sentinel data .*mapterhorn\.com/);
    });

    test('Name and sources of the view', async () => {
        const attribution = 'Imagery: EOX | <a href="https://mapterhorn.com/attribution">Terrain: Mapterhorn</a>';
        await show(async () => async () => ({ canvas: document.createElement('canvas'), attribution }));
        await expect.element(page.getByRole('img', { name: '3D view of Omalo → Dartlo' })).toBeVisible();
        await expect.element(block().getByText(/Imagery: EOX/)).toBeVisible();
        await expect
            .element(block().getByRole('link', { name: 'Terrain: Mapterhorn' }))
            .toHaveAttribute('href', 'https://mapterhorn.com/attribution');
    });

    test('Flat route', async () => {
        // the tile has one height everywhere
        const flat = new OffscreenCanvas(8, 8);
        const context = flat.getContext('2d') as OffscreenCanvasRenderingContext2D;
        context.fillStyle = 'rgb(129 0 0)';
        context.fillRect(0, 0, 8, 8);
        const blob = await flat.convertToBlob();
        const { plan } = reliefTiles(async () => new Response(blob));
        expect(await plan(SEGMENTS, new AbortController().signal)).toBeNull();
        expect(tiles.requested).toEqual([]);
    });

    test('Another color of the route', async () => {
        const limits: AbortController[] = [];
        vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
            limits.push(new AbortController());
            return limits[limits.length - 1].signal;
        });
        const draw = await reliefTiles().plan(SEGMENTS, new AbortController().signal);
        // the reader changes the color long after the page opened: the time of the relief is over
        for (const limit of limits) {
            limit.abort();
        }
        await expect(draw?.({ ...FRAME, color: '#000000' })).resolves.toHaveProperty('canvas');
    });

    test('Line changes during the drawing', async () => {
        const drawn: PlanRouteView = async (_, signal) => () =>
            new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
        const second: DrawView = async () => ({ canvas: document.createElement('canvas'), attribution: 'Relief' });
        const plan = vi.fn<PlanRouteView>().mockImplementationOnce(drawn).mockResolvedValue(second);
        const view = (segments: typeof SEGMENTS) => (
            <PlanRouteViewContext value={plan}>
                <div className="flex w-60 flex-col gap-4">
                    <RouteView3d segments={segments} color={COLOR} className="h-30" />
                </div>
            </PlanRouteViewContext>
        );
        const screen = await render(view(SEGMENTS));
        await expect.element(block()).toBeInTheDocument();
        await screen.rerender(view([[...SEGMENTS[0]].reverse()]));
        await expect.element(page.getByRole('img', { name: '3D view of the route' })).toBeInTheDocument();
        expect(plan).toHaveBeenCalledTimes(2);
    });

    test('View below the screen', async () => {
        const plan = vi.fn<PlanRouteView>(async () => null);
        await show(plan, 2000);
        await later();
        expect(plan).not.toHaveBeenCalled();
        page.getByTestId('column').element().scrollTo(0, 2000);
        await expect.poll(() => plan.mock.calls.length, SLOW).toBe(1);
    });

    test('Relief is not available', async () => {
        const { plan, requested } = reliefTiles(async () => new Response(null, { status: 503 }));
        await show(plan);
        await expect.poll(() => requested.length, SLOW).toBeGreaterThan(0);
        await later();
        expect(block().query()).toBeNull();
    });

    test('Imagery is not available', async () => {
        tiles.respond(/s2cloudless/, '/__status__/503/tile.jpg');
        await expectNoBlock(reliefTiles().plan);
    });

    test('Browser without WebGL', async () => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
            this: HTMLCanvasElement,
            ...args: unknown[]
        ) {
            return String(args[0]).startsWith('webgl') ? null : Reflect.apply(getContext, this, args);
        } as typeof getContext);
        await expectNoBlock(reliefTiles().plan);
    });

    test('Page closes before the picture is ready', async () => {
        const release = tiles.hold(/s2cloudless/);
        const screen = await show(reliefTiles().plan);
        await expect.poll(() => tiles.requested.length, SLOW).toBeGreaterThan(0);
        expect(document.querySelectorAll('.maplibregl-map')).toHaveLength(1);
        await screen.unmount();
        await expect.poll(() => document.querySelectorAll('.maplibregl-map').length, SLOW).toBe(0);
        release();
    });
});
