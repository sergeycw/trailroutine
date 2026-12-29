import { backToMap, expect, openTracks, routePage, test, trackCard } from './fixtures.ts';

// The optional sign-in and the saved routes on the build (spec account-interface). The account service is in memory
// (network.account), Google is a page that signs in and goes back. Test names are the scenarios of the spec; the
// states of the windows are in src/account/SignIn.browser.test.tsx.

const SITE = 'https://trailroutine.com';
// saveNktk({name: 'Mtatsminda', …}): the same track as in elevation-profile.spec.ts
const TBILISI = 'RAoCEAESNgoKTXRhdHNtaW5kYRIQCgbele0B0gMSBorn_gHzAhoWCICZ7QEQluT-ARoKGghUViB0b3dlcg==';
const VIEW = '#m=15/41.692/44.788&l=O';

// the tests start on the page of the route from the link: the list would close it
test.use({ tracksOpen: false });

test('Work without a sign-in', async ({ page, network }) => {
    await page.goto(`./${VIEW}&nktk=${TBILISI}`);
    await expect(routePage(page).getByRole('heading', { name: 'Mtatsminda' })).toBeVisible();
    const download = page.waitForEvent('download');
    await routePage(page).getByRole('button', { name: 'GPX' }).click();
    expect((await download).suggestedFilename()).toBe('Mtatsminda.gpx');
    await backToMap(page);
    await expect(trackCard(page)).toBeVisible();
    await page.reload();
    await openTracks(page);
    await expect(page.getByRole('button', { name: 'Mtatsminda', exact: true })).toBeVisible();
    await expect(page.getByTestId('tracks-saved')).toHaveText('Only in this browser');
    await expect(page.getByTestId('sign-in')).toHaveCount(0);
    expect(network.account.requests).toEqual([]);
});

test('Save before a sign-in with Google', async ({ page, network }) => {
    network.serveSite('trailroutine.com');
    await page.goto(`${SITE}/${VIEW}&nktk=${TBILISI}`);
    await backToMap(page);
    await page.getByTestId('save-bookmark').click();
    await page.getByTestId('sign-in').getByRole('button', { name: 'Continue with Google' }).click();
    await expect(page.getByTestId('save-bookmark')).toHaveAttribute('data-saved', 'true');
    await expect(trackCard(page).getByRole('heading', { name: 'Mtatsminda' })).toBeVisible();
    expect(network.account.routes.map(({ name }) => name)).toEqual(['Mtatsminda']);
    // the same place of the map, and the track is on it once
    await openTracks(page);
    expect(page.url()).toContain('m=15/41.69');
    await expect(page.locator('[data-testid="track-list"] li[data-track]')).toHaveCount(1);
    // a new load does not save again
    await page.reload();
    await openTracks(page);
    await expect(page.getByTestId('account-row')).toContainText('1 route, on any device');
    expect(network.account.requests.filter((request) => request === 'POST /routes')).toHaveLength(1);
});

test('Privacy page from the sign-in window', async ({ page, context }) => {
    await page.goto(`./${VIEW}`);
    await openTracks(page);
    await page.getByTestId('account-row').getByRole('button', { name: 'Sign in' }).click();
    const opened = context.waitForEvent('page');
    await page.getByTestId('sign-in').getByRole('link', { name: 'Privacy' }).click();
    const privacy = await opened;
    await expect(privacy.getByRole('heading', { level: 1 })).toHaveText(/privacy/i);
    expect(new URL(privacy.url()).pathname).toBe('/privacy');
    // the styles of the app fix the page to the window: this page must scroll
    const last = privacy.getByRole('heading', { level: 2 }).last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
});
