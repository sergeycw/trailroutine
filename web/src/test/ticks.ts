import type { Point } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { page } from 'vitest/browser';
import '@/index.css';
import { backToMap, click, features, finishEdit, P, pressEscape } from '@/test/map-events';
import { openTracks, press } from '@/test/render-app';
import { distance } from '@/tracks/geometry';
import { TRACK_TICKS } from '@/tracks/style';

// The start of the browser tests of the distance marks and the ruler in App. Routing is off: lines are straight, and
// lengths come from the waypoints.

export const VIEW = '#m=14/41.69/44.785&l=O';
export const A = P(41.685, 44.765);
// 2.3 km to the east of A along the parallel
export const B = P(41.685, 44.765 + 2300 / distance(A, P(41.685, 45.765)));

export const tickLabels = (map: MaplibreMap) =>
    features<Point>(map, TRACK_TICKS).map((feature) => feature.properties?.label as string);

export async function trackMenu(name: string | RegExp, item: string) {
    await press(page.getByRole('button', { name: typeof name === 'string' ? `Actions for ${name}` : name }));
    await page.getByRole('menuitemcheckbox', { name: item }).click();
}

export async function drawTrack(map: MaplibreMap, points: { lat: number; lng: number }[]) {
    await press(page.getByRole('button', { name: 'New track' }).first());
    for (const point of points) {
        await click(map, point);
    }
    pressEscape();
    await finishEdit();
    await backToMap();
    await openTracks();
}
