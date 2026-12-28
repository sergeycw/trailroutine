import { expect, openTracks, test } from './fixtures.ts';

// The test titles are the scenarios of the spec browser-routing-engine (openspec/specs/browser-routing-engine/spec.md).
// e2e does not start the real engine: the CheerpJ runtime is on a CDN, and the tests do not go to the network.

test('Прокладка выключена', async ({ page, network }) => {
    const engineRequests: string[] = [];
    page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.hostname.endsWith('leaningtech.com') || /^\/(brouter-wasm\/|tiles\/.*\.rd5$)/.test(url.pathname)) {
            engineRequests.push(request.url());
        }
    });
    await page.goto('./');
    await expect(page.locator('main .maplibregl-canvas')).toBeVisible();
    await expect.poll(() => network.tilesOf('Of').length).toBeGreaterThan(0);
    expect(engineRequests).toEqual([]);
    expect(page.workers().map((worker) => worker.url())).not.toContainEqual(expect.stringContaining('engine.worker'));
});

test.describe('активность по умолчанию', () => {
    test.use({ firstVisit: true });

    test('Первый визит', async ({ page, network }) => {
        await page.goto('./');
        await expect(page.locator('main .maplibregl-canvas')).toBeVisible();
        await expect.poll(() => network.tilesOf('Of').length).toBeGreaterThan(0);
        await openTracks(page);
        // Hiking is on, and the engine waits for the intent to draw
        await expect(page.getByRole('button', { name: 'Routing: Hiking', exact: true })).toBeVisible();
        expect(network.engineLoads).toBe(0);
        expect(page.workers().map((worker) => worker.url())).not.toContainEqual(
            expect.stringContaining('engine.worker'),
        );
    });

    test('Наведение на «New track»', async ({ page, network }) => {
        await page.goto('./');
        await expect(page.locator('main .maplibregl-canvas')).toBeVisible();
        await page.getByRole('button', { name: 'New track' }).hover();
        await expect.poll(() => network.engineLoads).toBe(1);
        // the exact name comes after «… BRouter engine is loading»: the test ends with a started engine, else the engine
        // would report a start failure to Sentry when the page closes
        await expect(page.getByRole('button', { name: 'Routing: Hiking', exact: true })).toBeVisible();
    });
});
