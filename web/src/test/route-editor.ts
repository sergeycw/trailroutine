import { page } from 'vitest/browser';
import '@/index.css';
import { type FakeRouter, fakeRouter } from '@/test/fake-router';
import { P } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { tiles } from '@/test/setup-app';
import type { LatLng } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';

// The start of the browser tests of the route editor in App on a real MapLibre map: tiles come from a fixture, the router
// is fake (the test answers the requests itself). Mouse: synthetic events on the canvas by map.project, so that both
// MapLibre and the drag handlers on window get them.

// Tbilisi, zoom 15 of the old client: ≈ 100 px between the points
// the basemap is the raster OpenStreetMap: it does not matter for the test, and the default vector basemap
// (OpenFreeMap) with a fixture (a real z12 tile) is drawn in all screen tiles and did not fit into the timeouts under
// the shared load of the browser tests (change openfreemap-default-basemap)
export const VIEW = '#m=15/41.69/44.785&l=O';
export const badge = () => page.getByTestId('routing-badge');
export const pendingLeg = () => page.getByTestId('pending-leg');
export const A = P(41.687, 44.78);
export const B = P(41.69, 44.785);
export const C = P(41.693, 44.79);
export const D = P(41.684, 44.775);

export function line(name: string, points: LatLng[]) {
    return saveNktk({ name, segments: [points], points: [] });
}

export async function render(
    hash: string,
    router: FakeRouter = fakeRouter({ auto: true }),
    activity?: string,
    options?: Parameters<typeof renderApp>[2],
) {
    if (activity) {
        localStorage.setItem('nakarte-web:routing-activity', activity);
    }
    const app = await renderApp(tiles, hash, { router, ...options });
    return { ...app, router };
}
