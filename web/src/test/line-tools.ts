import type { LineString } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { expect } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { type FakeRouter, fakeRouter } from '@/test/fake-router';
import { editPanel, features, legs, newTrack, P, pressEscape } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { A, B, C, VIEW } from '@/test/route-editor';
import { tiles } from '@/test/setup-app';
import type { LatLng } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';
import { TRACK_LINES } from '@/tracks/style';

// The start of the browser tests of the line tools in App on a real MapLibre map: tiles come from a fixture, the router
// is fake (the route is a bend in the middle, bend). Mouse and fingers are synthetic events on the canvas by
// map.project.

// a zigzag: an nktk polyline is simplified, and a point on the line between its neighbors would disappear
export const Z = [P(41.686, 44.776), P(41.689, 44.779), P(41.686, 44.782), P(41.689, 44.785), P(41.686, 44.788)];
export const OTHER = [P(41.694, 44.775), P(41.696, 44.779), P(41.694, 44.783)];

export function link(name: string, segments: LatLng[][]) {
    return saveNktk({ name, segments, points: [] });
}

export async function render(hash = VIEW, router: FakeRouter = fakeRouter({ auto: true }), options = {}) {
    localStorage.setItem('nakarte-web:routing-activity', 'hiking');
    const app = await renderApp(tiles, hash, { router, ...options });
    return { ...app, router };
}

export function rows() {
    return page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');
}

// the leg states of the edited line: routed, straight, unrouted (a pending leg is not drawn)
export const states = (map: MaplibreMap) => legs(map).map((leg) => leg.properties?.state);

// the segment indexes of tracks out of editing (the track layer has no edited segment)
export const segmentsOnMap = (map: MaplibreMap) =>
    [
        ...new Set(features<LineString>(map, TRACK_LINES).map((f) => `${f.properties?.id}:${f.properties?.segment}`)),
    ].sort();

// a track A–B–C with two routed legs «Hiking», editing continues, drawing is finished
export async function drawABC(map: MaplibreMap) {
    await newTrack(map, [A, B, C]);
    await expect.poll(() => states(map)).toEqual(['routed', 'routed']);
    pressEscape();
    await expect.element(editPanel()).not.toHaveAttribute('data-drawing');
}
