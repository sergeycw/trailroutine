import type { Map as MaplibreMap } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { click, fire, idle, newTrack, P, waypoints } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';

// Places on the far zooms of the default basemap, from the file of scripts/places/fixture.mjs: two huts that are one
// group up to zoom 11 of the address, a campsite and water. Test names are scenarios of the spec map-layers.

const VIEW = { region: '#m=8/42.69/44.53&l=Of', area: '#m=11/42.69/44.53&l=Of', valley: '#m=13/42.69/44.515&l=Of' };
const HUTS = P(42.69, 44.515);

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

// The fixture repeats one basemap tile everywhere, and its peaks take the room of the places: the labels are off
async function render(hash: string, options: Parameters<typeof renderApp>[2] = {}) {
    const { map } = await renderApp(tiles, hash, { tracksOpen: false, ...options });
    for (const { id, type } of map.getStyle().layers) {
        if (type === 'symbol' && id.startsWith('Of-') && !/-(far|near)-places/.test(id)) {
            map.setLayoutProperty(id, 'visibility', 'none');
        }
    }
    return map;
}

const shown = (map: MaplibreMap, ...layers: string[]) =>
    map
        .queryRenderedFeatures({ layers: layers.map((layer) => `Of-${layer}`) })
        .map(({ properties }) => [properties.kind, properties.n ?? properties.name].join(' '))
        .sort();

describe('Places on far zooms', () => {
    test('Near places are one sign', async () => {
        const map = await render(VIEW.region);
        await expect.poll(() => shown(map, 'far-places-groups')).toEqual(['hut 2']);
        // water is for the closer zooms
        expect(shown(map, 'near-places', 'near-places-groups')).toEqual([]);
    });

    test('More places when the map comes closer', async () => {
        const map = await render(VIEW.valley);
        await expect
            .poll(() => shown(map, 'far-places', 'near-places'))
            .toEqual(expect.arrayContaining(['hut Lower Hut', 'hut Upper Hut', 'water Cold Spring']));
        expect(shown(map, 'far-places-groups')).toEqual([]);
    });

    test('Click on a group', async () => {
        const map = await render(VIEW.area);
        await expect.poll(() => shown(map, 'far-places-groups')).toEqual(['hut 2']);
        await idle(map);
        fire(map, 'mousemove', HUTS);
        expect(map.getCanvas().style.cursor).toBe('pointer');
        await click(map, HUTS);
        await expect
            .poll(() => shown(map, 'far-places'))
            .toEqual(expect.arrayContaining(['hut Lower Hut', 'hut Upper Hut']));
        expect(map.getCenter().lng).toBeCloseTo(HUTS.lng, 2);
    });

    test('Click on a group while a line is drawn', async () => {
        const map = await render(VIEW.area, { router: fakeRouter({ auto: true }) });
        await expect.poll(() => shown(map, 'far-places-groups')).toEqual(['hut 2']);
        const zoom = map.getZoom();
        await newTrack(map, [P(42.7, 44.45), HUTS]);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(map.getZoom()).toBe(zoom);
    });

    test('Places not available', async () => {
        const placesFile = { getKey: () => 'broken', getBytes: () => Promise.reject(new Error('503')) };
        const { map } = await renderApp(tiles, VIEW.valley, { tracksOpen: false, placesFile });
        await expect.poll(() => map.queryRenderedFeatures({ layers: ['Of-peaks'] }).length).toBeGreaterThan(0);
        expect(shown(map, 'far-places', 'far-places-groups')).toEqual([]);
        expect(map.getLayer('Tt')).toBeUndefined();
        expect(page.getByText('OpenFreeMap Outdoor is unavailable').all()).toHaveLength(0);
        expect(page.getByText('Map tiles failed to load').all()).toHaveLength(0);
    });
});
