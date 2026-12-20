import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';

// The snow on a real map; the tiles are a fixture. The test titles are the scenarios of the spec web-client.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(() => {
    expect(tiles.external, 'requests past localhost and the tiles').toEqual([]);
});
const snow = () => document.querySelector<HTMLCanvasElement>('[data-testid=snow]');

describe('New Year snow', () => {
    test('Snow after the load', async () => {
        await renderApp(tiles, '#m=8/46/8&l=O', { now: new Date(2026, 11, 24) });
        await expect.poll(snow).not.toBeNull();
        // the snow takes no clicks and is under the map controls
        expect(getComputedStyle(snow() as HTMLCanvasElement).pointerEvents).toBe('none');
        await page.getByRole('button', { name: 'All layers' }).click();
        await expect.element(page.getByTestId('layer-switcher')).toBeVisible();
        // 6 s of snow and 3 s of the fade, then the canvas goes away
        await expect.poll(snow, { timeout: 15_000 }).toBeNull();
    });

    test('No snow out of the season', async () => {
        await renderApp(tiles, '#m=8/46/8&l=O', { now: new Date(2027, 0, 8) });
        await new Promise((resolve) => setTimeout(resolve, 500));
        expect(snow()).toBeNull();
    });
});
