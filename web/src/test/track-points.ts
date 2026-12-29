import type { Point } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { expect } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { features, P } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { tiles } from '@/test/setup-app';
import { TRACK_POINTS } from '@/tracks/style';

// The start of the browser tests of the track points in App on a real MapLibre map: clicks are synthetic events on the
// canvas by map.project.

// the basemap is raster OpenStreetMap: it does not matter to the test, and the default vector basemap (OpenFreeMap)
// with the fixture (a real z12 tile) is drawn in all tiles of the screen and did not fit in the timeouts under the
// total load of the browser tests (change openfreemap-default-basemap)
export const VIEW = '#m=15/41.69/44.785&l=O';
export const SPOT = P(41.6912345, 44.7812345);
export const ELSEWHERE = P(41.688, 44.789);
export const FAR = P(41.692, 44.776);

export async function render(hash: string, options: Parameters<typeof renderApp>[2] = {}) {
    return renderApp(tiles, `${VIEW}${hash}`, { router: fakeRouter({ auto: true }), ...options });
}

export const points = (map: MaplibreMap) =>
    features<Point>(map, TRACK_POINTS).map((f) => ({
        name: f.properties?.name as string,
        at: P(f.geometry.coordinates[1], f.geometry.coordinates[0]),
    }));
export const names = (map: MaplibreMap) => points(map).map((point) => point.name);

export const nameField = () => page.getByRole('textbox', { name: 'Point name' });

export async function trackMenu(name: string, item: string) {
    await page.getByRole('button', { name: `Actions for ${name}` }).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
}

// type a name in the new point window and confirm it
export async function confirmName(map: MaplibreMap, name: string) {
    await expect.element(nameField()).toBeVisible();
    await nameField().fill(name);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect.element(nameField()).not.toBeInTheDocument();
    await expect.poll(() => names(map)).toContain(name);
}

export const pointLink = `&nktp=${SPOT.lat}/${SPOT.lng}/Spring`;
