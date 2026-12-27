import type { Page } from '@playwright/test';
import { expect, mapPoint, openTracks, test } from './fixtures.ts';

// The layout for a finger (spec web-client, «Sizes for a finger» and «Buttons of a phone»; design phone-pass). It is in
// e2e and not in the browser tests: the rules are under (pointer: coarse), and only a context with hasTouch has it. The
// test titles are the scenarios of the spec.

const VIEW = './#m=15/41.69/44.785';

// The track «Mtatsminda» of e2e/tracks.spec.ts and its nktl key
const MTATSMINDA = 'RAoCEAESNgoKTXRhdHNtaW5kYRIQCgbele0B0gMSBorn_gHzAhoWCICZ7QEQluT-ARoKGghUViB0b3dlcg==';
const STORED_KEY = 'KYOMJFo4WrootHEbXrMSTA';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function boxOf(page: Page, name: string) {
    const box = await button(page, name).boundingBox();
    if (!box) {
        throw new Error(`no button ${name}`);
    }
    return box;
}

// The visible buttons lower than 44 px; poll it, a menu opens with a scale animation. The buttons of a capsule are 42 px, and its glass edge adds 1 px on each side
function lowButtons(page: Page) {
    return page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('button, [role=menuitem], [role=option]')]
            .filter((element) => element.checkVisibility() && element.getBoundingClientRect().height > 0)
            .map((element) => {
                const capsule = element.closest('.maplibregl-ctrl-group, .glass.rounded-full');
                const edge = capsule && capsule !== element ? 2 : 0;
                return {
                    name: element.getAttribute('aria-label') ?? element.textContent,
                    height: Math.round(element.getBoundingClientRect().height) + edge,
                };
            })
            .filter(({ height }) => height < 44),
    );
}

async function drawTrack(page: Page) {
    await button(page, 'New track').first().tap();
    for (const offset of [
        { dx: -80, dy: 40 },
        { dx: 40, dy: 90 },
    ]) {
        const { x, y } = await mapPoint(page, offset);
        await page.touchscreen.tap(x, y);
    }
    await expect(page.getByTestId('edit-length')).toHaveText(/[1-9]/);
}

test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, tracksOpen: false });

    test('Targets on a phone', async ({ page }) => {
        await page.goto(VIEW);
        await expect(button(page, 'All layers')).toBeVisible();
        await expect.poll(() => lowButtons(page)).toEqual([]);
        await drawTrack(page);
        await expect.poll(() => lowButtons(page)).toEqual([]);
        await page.getByRole('button', { name: 'Finish editing' }).tap();
        await expect(page.getByTestId('track-card')).toBeVisible();
        await openTracks(page);
        await page.getByRole('button', { name: /^Actions for/ }).tap();
        await expect(page.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
        await expect.poll(() => lowButtons(page)).toEqual([]);
    });

    test('Layers stay in one tap', async ({ page }) => {
        await page.goto(VIEW);
        for (const name of ['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite', 'Strava heatmap (all)']) {
            await expect(button(page, name)).toBeVisible();
        }
        const layers = await boxOf(page, 'All layers');
        const streetView = await boxOf(page, 'Street View');
        const feedback = await boxOf(page, 'Send feedback');
        expect(layers.y).toBeLessThan(332);
        expect(streetView.y).toBeGreaterThan(332);
        expect(streetView.y).toBeLessThan(feedback.y);
        await expect(page.locator('.maplibregl-ctrl-geolocate')).toBeVisible();
        await expect(button(page, 'Zoom in')).toBeHidden();
        await button(page, 'Google Satellite').tap();
        await expect(page).toHaveURL(/l=L/);
    });
});

test.describe('shared route on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, tracksOpen: false });

    test('Sheet on a phone', async ({ page, network }) => {
        network.storage.set(STORED_KEY, MTATSMINDA);
        await page.goto(`./#l=O&nktl=${STORED_KEY}`);
        const sheet = page.getByRole('complementary', { name: 'Shared route' });
        await expect(sheet).toHaveAttribute('data-position', 'half');
        await expect.poll(() => lowButtons(page)).toEqual([]);
        await button(page, 'Resize the panel').tap();
        await expect(sheet).toHaveAttribute('data-position', 'full');
        await button(page, 'Close').tap();
        await expect(sheet).toHaveCount(0);
        await expect(button(page, 'Share').first()).toBeVisible();
    });
});

test.describe('phone on its side', () => {
    test.use({ viewport: { width: 740, height: 340 }, isMobile: true, hasTouch: true, tracksOpen: false });

    test('Phone on its side', async ({ page }) => {
        await page.goto(VIEW);
        for (const name of ['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite', 'All layers']) {
            await expect(button(page, name)).toBeVisible();
        }
        const feedback = await boxOf(page, 'Send feedback');
        const streetView = await boxOf(page, 'Street View');
        const geolocate = await page.locator('.maplibregl-ctrl-geolocate').boundingBox();
        expect(Math.abs(streetView.y - feedback.y)).toBeLessThanOrEqual(1);
        expect(Math.abs((geolocate?.y ?? 0) - feedback.y)).toBeLessThanOrEqual(1);
        expect(streetView.x + streetView.width).toBeLessThan(geolocate?.x ?? 0);
    });
});

test.describe('narrow window', () => {
    test.use({ viewport: { width: 390, height: 664 }, isMobile: false, hasTouch: false, tracksOpen: false });

    test('Narrow window with a mouse', async ({ page }) => {
        await page.goto(VIEW);
        for (const name of ['New track', 'Google Satellite', 'Send feedback']) {
            expect(await boxOf(page, name)).toMatchObject({ width: 36, height: 36 });
        }
        await expect(button(page, 'Zoom in')).toBeVisible();
    });

    test('Shade control leaves the attribution button free', async ({ page }) => {
        await page.goto('./#m=14/42.66000/44.64000&l=O/Sh');
        await expect(page.getByTestId('shade-control')).toBeVisible();
        await page.getByTitle('Toggle attribution').click();
        await expect(page.getByRole('link', { name: 'OpenStreetMap' }).first()).toBeVisible();
    });
});
