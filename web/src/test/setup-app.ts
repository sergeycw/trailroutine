import { afterEach, beforeEach, expect } from 'vitest';
import { cleanup } from 'vitest-browser-react';
import { type FixtureTiles, fixtureTiles } from './tiles';

// The common hooks of the browser tests of App: an empty storage and new fixture tiles for each test, and no request
// past localhost and the tiles after it.

// the tiles of the current test: the import is a live binding, `setupApp` replaces the value before each test
export let tiles: FixtureTiles;

// A test file calls it once at the top level. Hooks after a test run in the reverse order: a hook that must run after
// the unmount of App goes before this call.
export function setupApp() {
    beforeEach(() => {
        localStorage.clear();
        tiles = fixtureTiles();
    });

    afterEach(async () => {
        await cleanup();
        expect(tiles.external, 'requests past localhost and the tiles').toEqual([]);
    });
}
