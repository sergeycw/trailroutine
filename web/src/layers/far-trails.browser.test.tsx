import type { Map as MaplibreMap } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';

// The main trails on the far zooms of the default basemap, from the file of scripts/trails/fixture.mjs: a long trail
// and, from zoom 13 of the address, a short one. Test names are scenarios of the spec map-layers.

const view = (zoom: number) => `#m=${zoom}/42.705/44.515&l=Of`;

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

// the zooms where the drawn trails start (the property z of the file)
const shown = (map: MaplibreMap) =>
    [...new Set(map.queryRenderedFeatures({ layers: ['Of-far-trails'] }).map(({ properties }) => properties.z))].sort();

describe('Main trails on far zooms', () => {
    test('Only long trails from far', async () => {
        const { map } = await renderApp(tiles, view(10), { tracksOpen: false });
        await expect.poll(() => shown(map)).toEqual([8]);
    });

    test('More trails when the map comes closer', async () => {
        const { map } = await renderApp(tiles, view(13), { tracksOpen: false });
        await expect.poll(() => shown(map)).toEqual([12, 8]);
    });

    test('All trails near', async () => {
        const { map } = await renderApp(tiles, view(15), { tracksOpen: false });
        await expect.poll(() => map.queryRenderedFeatures({ layers: ['Of-path'] }).length).toBeGreaterThan(0);
        expect(shown(map)).toEqual([]);
    });

    test('Trails not available', async () => {
        const trailsFile = { getKey: () => 'broken', getBytes: () => Promise.reject(new Error('503')) };
        const { map } = await renderApp(tiles, view(13), { tracksOpen: false, trailsFile });
        await expect.poll(() => map.queryRenderedFeatures({ layers: ['Of-peaks'] }).length).toBeGreaterThan(0);
        expect(shown(map)).toEqual([]);
        expect(map.getLayer('Tt')).toBeUndefined();
        expect(page.getByText('OpenFreeMap Outdoor is unavailable').all()).toHaveLength(0);
        expect(page.getByText('Map tiles failed to load').all()).toHaveLength(0);
    });
});
