import { defineConfig, devices } from '@playwright/test';

// e2e against the built app (vite preview serves build/ from the root, as Pages does in production).
// Build before the run: npm run build && npm run e2e. The tests do not go to the network — e2e/fixtures.ts.
const BASE_URL = 'http://localhost:4173/';

export default defineConfig({
    testDir: 'e2e',
    forbidOnly: !!process.env.CI,
    reporter: process.env.CI ? 'github' : 'list',
    // the runners of GitHub draw the map without a GPU, and a slow one needs more than the default 30 s for the long tests
    timeout: process.env.CI ? 60_000 : 30_000,
    // One retry in CI only: a slow runner fails a different test from run to run, and one such failure stopped a whole
    // deploy. The report marks a test that passed on the retry as flaky: fix it, do not add retries. Locally a flaky
    // test fails at once
    retries: process.env.CI ? 1 : 0,
    // reducedMotion: no New Year snow (web/src/seasonal/) in the season, so a run in the season does the same work as
    // a run out of it. The browser test of the snow checks the snow
    use: { baseURL: BASE_URL, trace: 'retain-on-failure', reducedMotion: 'reduce' },
    // Chrome on iPad uses WebKit, so the same e2e also run in WebKit with the iPad window. The tests that Playwright
    // cannot run in WebKit skip there with the reason.
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        {
            name: 'ipad-webkit',
            use: { ...devices['iPad Pro 11'] },
            // the Linux WebKit of the CI draws the map on the CPU, slower than Chromium: the default is 5 s
            expect: { timeout: process.env.CI ? 15_000 : 5_000 },
        },
    ],
    webServer: { command: 'npx vite preview', url: BASE_URL, reuseExistingServer: !process.env.CI },
});
