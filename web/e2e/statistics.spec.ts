import type { Request } from '@playwright/test';
import { backToMap, expect, test } from './fixtures.ts';

// The usage statistics on the build (spec usage-statistics): the real addresses, headers and browser history. The moment
// of each action is in src/statistics/Statistics.browser.test.tsx. Test names are the scenarios of the spec.

const SITE = 'https://trailroutine.com';
const OLD_SITE = 'https://nakarte-routing.pages.dev';
const STATISTICS = 'https://account.trailroutine.com/statistics';
const VIEW = '#m=15/41.692/44.788&l=O';
const TBILISI = 'RAoCEAESNgoKTXRhdHNtaW5kYRIQCgbele0B0gMSBorn_gHzAhoWCICZ7QEQluT-ARoKGghUViB0b3dlcg==';

test.use({ tracksOpen: false });

const isEvent = (request: Request) => request.url().startsWith(STATISTICS) && request.method() === 'POST';

test('Second start on one day', async ({ page, network }) => {
    network.serveSite('trailroutine.com');
    const events: Request[] = [];
    page.on('request', (request) => isEvent(request) && events.push(request));
    await page.goto(`${SITE}/${VIEW}`);
    await expect.poll(() => network.account.statistics).toHaveLength(1);
    expect(network.account.statistics[0].path).toBe('/statistics');
    expect(network.account.statistics[0].events).toContain('visit');
    await page.reload();
    await expect(page.getByTestId('layers-button')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(network.account.statistics).toHaveLength(1);
    expect(network.account.requests).toEqual([]);
    expect(events).toHaveLength(1);
});

test('A request with a cookie', async ({ page, network, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'WebKit does not give the cookie header of a replaced request');
    network.serveSite('trailroutine.com');
    // the browser has the cookie of a session, and only the request for the account takes it with it
    await context.addCookies([
        {
            name: 'session',
            value: 'test',
            domain: 'account.trailroutine.com',
            path: '/',
            secure: true,
            sameSite: 'Lax',
        },
    ]);
    await context.addInitScript(() => localStorage.setItem('nakarte-web:account', '1'));
    const anonymous = page.waitForRequest((request) => isEvent(request) && request.url() === STATISTICS);
    const ofAccount = page.waitForRequest((request) => isEvent(request) && request.url() === `${STATISTICS}/account`);
    await page.goto(`${SITE}/${VIEW}`);
    const headers = await (await anonymous).allHeaders();
    expect(headers.cookie).toBeUndefined();
    // the address of the page can have a route in it: only the origin goes with the request
    expect(headers.referer ?? `${SITE}/`).toBe(`${SITE}/`);
    expect((await (await ofAccount).allHeaders()).cookie).toBe('session=test');
});

test('Switch-off mark', async ({ page, network }) => {
    network.serveSite('trailroutine.com');
    await page.goto(`${SITE}/${VIEW}&nostats&nktk=${TBILISI}`);
    await backToMap(page);
    await expect(page.getByTestId('layers-button')).toBeVisible();
    expect(page.url()).not.toContain('nostats');
    expect(page.url()).toContain('m=15/41.69');
    expect(page.url()).toContain('l=O');
    await page.reload();
    await expect(page.getByTestId('layers-button')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(network.account.statistics).toEqual([]);
});

test('Switch in an open tab', async ({ page, network }) => {
    network.serveSite('trailroutine.com');
    await page.goto(`${SITE}/${VIEW}`);
    await expect.poll(() => network.account.statistics).toHaveLength(1);
    const mark = () => page.evaluate(() => localStorage.getItem('nakarte-web:no-statistics'));
    // the owner types the address in the tab of the site: the page does not load again
    await page.evaluate(() => location.assign('#nostats'));
    await expect.poll(mark).toBe('1');
    await expect.poll(() => page.url()).not.toContain('nostats');
    await page.evaluate(() => location.assign('#stats'));
    await expect.poll(mark).toBeNull();
    await expect.poll(() => page.url()).not.toContain('stats');
    expect(network.account.statistics).toHaveLength(1);
});

test('Switch on the Privacy page', async ({ page, network }) => {
    network.serveSite('trailroutine.com');
    await page.goto(`${SITE}/privacy`);
    await page.getByRole('link', { name: 'trailroutine.com/#nostats' }).click();
    await expect(page.getByTestId('layers-button')).toBeVisible();
    await expect.poll(() => page.url()).not.toContain('nostats');
    await page.waitForLoadState('networkidle');
    expect(network.account.statistics).toEqual([]);
});

test('Not the site', async ({ page, network }) => {
    await page.goto(`./${VIEW}`);
    await expect(page.getByTestId('layers-button')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(network.account.statistics).toEqual([]);
});

test('Mark at the old address', async ({ page, network }) => {
    network.serveSite('trailroutine.com', 'nakarte-routing.pages.dev');
    await page.goto(`${OLD_SITE}/#nostats`);
    await expect.poll(() => page.url()).toContain(SITE);
    await expect(page.getByTestId('layers-button')).toBeVisible();
    await expect.poll(() => page.url()).not.toContain('nostats');
    await page.waitForLoadState('networkidle');
    expect(network.account.statistics).toEqual([]);
});
