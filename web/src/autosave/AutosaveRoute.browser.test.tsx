import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import type { SegmentRoute } from '@/routing/line';
import {
    database,
    lineFeatures,
    MOVED,
    reload,
    rows,
    setupAutosave,
    start,
    trackMenu,
    unrouted,
} from '@/test/autosave-app';
import { bend, fakeRouter } from '@/test/fake-router';
import {
    drag,
    editPanel,
    editTrack,
    fire,
    idle,
    key,
    legs,
    near,
    newTrack,
    P,
    pressEscape,
    waypoints,
} from '@/test/map-events';
import { AUTO_ACTIONS, openTracks, renderApp } from '@/test/render-app';
import { A, B, C, VIEW } from '@/test/route-editor';
import { tiles } from '@/test/setup-app';
import { saveNktk } from '@/tracks/nktk';

// Autosave of the route markup in App (the "reload" is in src/test/autosave-app.ts). The test titles are the scenarios
// of the spec route-editing.

setupAutosave();

// a track A–B–C with two legs routed with «Hiking»; the drawing is finished, and the edit too
async function drawABC(map: MaplibreMap) {
    await newTrack(map, [A, B, C]);
    await expect.poll(() => unrouted(map)).toEqual([false, false]);
    pressEscape();
    pressEscape();
    await expect.element(editPanel()).not.toBeInTheDocument();
}

// after the reload: the track is in place, and the route points are hidden: outside the edit it is one line through
// all vertices; in the edit only the waypoints are visible, and both legs are routed
async function expectRoutedABC(map: MaplibreMap) {
    await expect.element(rows()).toHaveLength(1);
    await expect.poll(() => lineFeatures(map)[0]?.geometry.coordinates.length).toBe(5);
    await editTrack(map, B);
    await expect.poll(() => waypoints(map)).toHaveLength(3);
    expect(unrouted(map)).toEqual([false, false]);
}

describe('Разметка маршрута переживает перезагрузку', () => {
    test('Перезагрузка страницы', async () => {
        const db = database();
        const first = await start(db);
        await drawABC(first.map);
        const { map, router } = await reload(db);
        await expectRoutedABC(map);
        await drag(map, B, MOVED);
        await expect.poll(() => router.calls.length).toBe(2);
        expect(router.calls.map((call) => call.activity.id)).toEqual(['hiking', 'hiking']);
        expect(near(router.calls[0].from, A) && near(router.calls[1].to, C)).toBe(true);
    });

    test('Последний отрезок трека', async () => {
        const db = database();
        const first = await start(db);
        await drawABC(first.map);
        const { map } = await reload(db);
        await expectRoutedABC(map);
        expect(legs(map)).toHaveLength(2);
    });

    test('Конец рисования по Escape', async () => {
        const db = database();
        const first = await start(db);
        await newTrack(first.map, [A, B, C]);
        await expect.poll(() => unrouted(first.map)).toEqual([false, false]);
        // one second without a mouse move, then Escape: this is how the old client lost the last point
        await new Promise((resolve) => setTimeout(resolve, 1000));
        pressEscape();
        const { map } = await reload(db);
        await expectRoutedABC(map);
        expect(near(waypoints(map)[2], C)).toBe(true);
    });

    test('Трек после undo и redo', async () => {
        const db = database();
        const first = await start(db);
        await newTrack(first.map, [A, B, C]);
        await expect.poll(() => unrouted(first.map)).toEqual([false, false]);
        key({ key: 'z', code: 'KeyZ', metaKey: true });
        await expect.poll(() => waypoints(first.map)).toHaveLength(2);
        key({ key: 'z', code: 'KeyZ', metaKey: true, shiftKey: true });
        await expect.poll(() => waypoints(first.map)).toHaveLength(3);
        pressEscape();
        pressEscape();
        const { map } = await reload(db);
        await expectRoutedABC(map);
    });

    test('Разворот трека', async () => {
        const db = database();
        const first = await start(db);
        await drawABC(first.map);
        await openTracks();
        await trackMenu(AUTO_ACTIONS, 'Reverse');
        const { map } = await reload(db);
        await expectRoutedABC(map);
        expect(near(waypoints(map)[0], C) && near(waypoints(map)[2], A)).toBe(true);
    });

    test('Опорная точка на прямой', async () => {
        const db = database();
        const first = await start(db);
        await newTrack(first.map, [A, C]);
        await expect.poll(() => unrouted(first.map)).toEqual([false]);
        pressEscape();
        // a point in the middle between A and the bend of the stub route: an insert without a drag puts it on the
        // straight line
        const [corner] = bend(A, C);
        const onLine = P((A.lat + corner.lat) / 2, (A.lng + corner.lng) / 2);
        await idle(first.map);
        fire(first.map, 'mousemove', onLine);
        fire(first.map, 'mousedown', onLine);
        fire(first.map, 'mouseup', onLine);
        fire(first.map, 'click', onLine);
        await expect.poll(() => waypoints(first.map)).toHaveLength(3);
        expect(first.router.calls).toHaveLength(1);
        pressEscape();
        const { map } = await reload(db);
        await expect.element(rows()).toHaveLength(1);
        await editTrack(map, A);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        expect(near(waypoints(map)[1], onLine)).toBe(true);
        expect(unrouted(map)).toEqual([false, false]);
    });

    test('Перезагрузка во время прокладки', async () => {
        const db = database();
        const first = await start(db, VIEW, fakeRouter());
        await newTrack(first.map, [A, C]);
        await expect.element(page.getByTestId('routing-badge')).toBeInTheDocument();
        const { map } = await reload(db);
        await expect.element(rows()).toHaveLength(1);
        await editTrack(map, P((A.lat + C.lat) / 2, (A.lng + C.lng) / 2));
        await expect.poll(() => unrouted(map)).toEqual([true]);
    });
});

describe('Разметка маршрута в ссылке, в файлах — только геометрия', () => {
    test('Открытие ссылки', async () => {
        const [corner] = bend(A, C);
        const route: SegmentRoute = { waypoints: [0, 2], legs: [{ state: 'routed', activity: 'hiking' }] };
        const nktk = saveNktk({ name: 'Routed', segments: [[A, corner, C]], points: [], routes: [route] });
        const router = fakeRouter({ auto: true });
        localStorage.setItem('nakarte-web:routing-activity', 'mtb');
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${nktk}`, { router });
        await expect.element(rows()).toHaveLength(1);
        await editTrack(map, A);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(unrouted(map)).toEqual([false]);
        await drag(map, C, MOVED);
        await expect.poll(() => router.calls.length).toBe(1);
        expect(router.calls[0].activity.id).toBe('hiking');
    });
});
