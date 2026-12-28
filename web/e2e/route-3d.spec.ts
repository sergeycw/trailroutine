import { expect, routePage, test } from './fixtures.ts';

// The 3D view on the page of a route in the built app (spec route-page, «3D view of a route»): its own chunk, a second
// map and its tiles. The other scenarios are in the browser tests of src/route-3d and src/route-page.

// saveNktk of the track «Mtatsminda», as in tracks.spec.ts
const TBILISI = 'RAoCEAESNgoKTXRhdHNtaW5kYRIQCgbele0B0gMSBorn_gHzAhoWCICZ7QEQluT-ARoKGghUViB0b3dlcg==';
const ROUTE = `./#m=12/41.7/44.8&l=O&nktk=${TBILISI}`;

test.use({ tracksOpen: false });

test('Route without photos', async ({ page, network }) => {
    // two maps draw at the same time, and a runner without a GPU is slow
    test.slow();
    network.hills();
    await page.goto(ROUTE);
    await expect(routePage(page).getByRole('img', { name: '3D view of Mtatsminda' })).toBeVisible({ timeout: 25_000 });
    await expect(routePage(page).getByRole('link', { name: 'Terrain: Mapterhorn' })).toBeVisible();
    // the map of the picture is gone
    await expect(page.locator('.maplibregl-map')).toHaveCount(1);
    expect(network.tilesOf('S2').length).toBeGreaterThan(0);
});

test('Imagery is not available', async ({ page, network }) => {
    network.hills();
    network.failTiles('S2');
    await page.goto(ROUTE);
    await expect.poll(() => network.tilesOf('S2').length, { timeout: 25_000 }).toBeGreaterThan(0);
    await expect(page.getByTestId('route-3d')).toHaveCount(0);
    await expect(routePage(page).getByRole('heading', { name: 'Mtatsminda' })).toBeVisible();
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0);
});

test('Browser without WebGL', async ({ page, network }) => {
    network.hills();
    // the main map gets its context, and the map of the picture does not: a browser has a limit of contexts
    await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        const state = window as Window & { refusedContexts?: number };
        let main: HTMLCanvasElement | null = null;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
            if (!String(args[0]).startsWith('webgl') || (main ?? this) === this) {
                const context = Reflect.apply(getContext, this, args);
                main ??= String(args[0]).startsWith('webgl') && context ? this : null;
                return context;
            }
            state.refusedContexts = (state.refusedContexts ?? 0) + 1;
            return null;
        } as typeof getContext;
    });
    await page.goto(ROUTE);
    const refused = () => page.evaluate(() => (window as Window & { refusedContexts?: number }).refusedContexts ?? 0);
    await expect.poll(refused, { timeout: 25_000 }).toBeGreaterThan(0);
    await expect(page.getByTestId('route-3d')).toHaveCount(0);
    await expect(routePage(page).getByRole('heading', { name: 'Mtatsminda' })).toBeVisible();
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0);
});
