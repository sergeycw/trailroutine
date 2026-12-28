import type { Point } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import {
    chooseFromMenu,
    click,
    editPanel,
    features,
    longPress,
    mapMenu,
    menuItems,
    near,
    newTrack,
    P,
    pageOf,
    rightClick,
    routePage,
    waypoints,
} from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { saveNktk } from '@/tracks/nktk';
import { TRACK_POINTS } from '@/tracks/style';

// The menu of the empty map in App on a real MapLibre map (spec web-client, «Menu of the empty map»; spec tracks,
// «Point from the map menu»). Test names are spec scenarios.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

// raster OpenStreetMap: the tests do not need the vector basemap (TrackPoints.browser.test.tsx)
const VIEW = '#m=15/41.69/44.785&l=O';
const HERE = P(41.6912345, 44.7812345);
const THERE = P(41.688, 44.789);
const ASIDE = P(41.692, 44.787);

const FREE = ['Route from here', 'Add point here', 'Measure from here', 'Street View here', 'Copy coordinates'];
const DURING_EDIT = ['Add point here', 'Street View here', 'Copy coordinates'];

async function render(hash = '', options: Parameters<typeof renderApp>[2] = {}) {
    return renderApp(tiles, `${VIEW}${hash}`, { router: fakeRouter({ auto: true }), ...options });
}

const pointsOnMap = (map: MaplibreMap) =>
    features<Point>(map, TRACK_POINTS).map((f) => ({
        name: f.properties?.name as string,
        track: f.properties?.id as string,
        at: P(f.geometry.coordinates[1], f.geometry.coordinates[0]),
    }));
const nameField = () => page.getByRole('textbox', { name: 'Point name' });

describe('Menu of the empty map', () => {
    test('Menu items', async () => {
        const { map } = await render();
        await rightClick(map, HERE);
        expect(await menuItems()).toEqual(FREE);
    });

    test('Route from here', async () => {
        const { map } = await render();
        await rightClick(map, HERE);
        await chooseFromMenu('Route from here');
        await expect.element(editPanel()).toBeVisible();
        await click(map, THERE);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(near(waypoints(map)[0], HERE) && near(waypoints(map)[1], THERE)).toBe(true);
    });

    test('Measure from here', async () => {
        const { map } = await render();
        await rightClick(map, HERE);
        await chooseFromMenu('Measure from here');
        await click(map, P(HERE.lat - 0.0045, HERE.lng));
        await expect.element(page.getByTestId('ruler-length')).toHaveTextContent('0.50 km');
        // the line of the ruler is not a track: no point can go to it
        await rightClick(map, THERE);
        expect(await menuItems()).toEqual(['Street View here', 'Copy coordinates']);
    });

    test('Copy the coordinates of a place', async () => {
        const copied: string[] = [];
        const { map } = await render('', {
            writeClipboard: async (text) => {
                copied.push(await text);
            },
        });
        await rightClick(map, HERE);
        await chooseFromMenu('Copy coordinates');
        // the coordinates of a synthetic click are whole pixels
        await expect.poll(() => copied).toHaveLength(1);
        const [lat, lng] = copied[0].split(' ').map(Number);
        expect(copied[0]).toMatch(/^\d+\.\d{5} \d+\.\d{5}$/);
        expect(near(P(lat, lng), HERE)).toBe(true);
    });

    test('Menu during the drawing', async () => {
        const { map } = await render();
        await newTrack(map, [HERE, THERE]);
        await rightClick(map, ASIDE);
        expect(await menuItems()).toEqual(DURING_EDIT);
        await userEvent.keyboard('{Escape}');
        await expect.element(mapMenu()).not.toBeInTheDocument();
        await click(map, ASIDE);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
    });

    test('Long press on the empty map', async () => {
        const { map } = await render();
        await longPress(map, HERE);
        expect(await menuItems()).toEqual(FREE);
    });

    test('no menu while a tool waits for a click', async () => {
        const { map } = await render();
        await newTrack(map, [HERE, THERE]);
        await rightClick(map, THERE);
        await chooseFromMenu('Join');
        await expect.element(page.getByTestId('tool-hint')).toBeVisible();
        await rightClick(map, ASIDE);
        await expect.element(mapMenu()).not.toBeInTheDocument();
    });
});

describe('Point from the map menu', () => {
    const link = (name: string, lng: number) =>
        saveNktk({ name, segments: [[P(41.686, lng), P(41.684, lng + 0.002), P(41.686, lng + 0.004)]], points: [] });

    test('Point in the selected track', async () => {
        const { map } = await render(`&nktk=${link('First', 44.78)}/${link('Second', 44.788)}`);
        await page.getByRole('button', { name: 'Second', exact: true }).click();
        await expect.element(pageOf('Second')).toBeVisible();
        // the map shows the whole track: a point past the line, over the sheet of the page
        await rightClick(map, map.unproject([60, 60]));
        await chooseFromMenu('Add point here');
        await expect.element(nameField()).toHaveValue('001');
        // the menu is closed, and the focus stays in the field: the user types the name at once
        await expect.element(mapMenu()).not.toBeInTheDocument();
        await expect.element(nameField()).toHaveFocus();
        await expect.element(pageOf('Second')).toBeVisible();
        expect(pointsOnMap(map)).toHaveLength(1);
    });

    test('Point during an edit', async () => {
        const { map } = await render();
        await newTrack(map, [HERE, THERE]);
        await rightClick(map, ASIDE);
        await chooseFromMenu('Add point here');
        await page.getByRole('button', { name: 'Water' }).click();
        await expect.poll(() => pointsOnMap(map).map((point) => point.name)).toEqual(['Water']);
        await expect.element(editPanel()).toBeVisible();
        // the drawing goes on
        await click(map, P(41.6945, 44.789));
        await expect.poll(() => waypoints(map)).toHaveLength(3);
    });

    test('Point without a track', async () => {
        const { map } = await render('', { places: () => [{ name: 'Omalo', reach: 3000, ...HERE }] });
        await rightClick(map, HERE);
        await chooseFromMenu('Add point here');
        await userEvent.keyboard('{Enter}');
        await expect.element(nameField()).not.toBeInTheDocument();
        await rightClick(map, THERE);
        await chooseFromMenu('Add point here');
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => pointsOnMap(map).map((point) => point.name)).toEqual(['001', '002']);
        expect(new Set(pointsOnMap(map).map((point) => point.track)).size).toBe(1);
        // the points do not open the page of their track: the user goes on with the map
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.element(page.getByRole('button', { name: 'Omalo, points', exact: true })).toBeVisible();
    });
});
