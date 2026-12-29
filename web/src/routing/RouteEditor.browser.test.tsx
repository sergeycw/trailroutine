import type { LineString } from 'geojson';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import {
    click,
    editPanel,
    editTrack,
    features,
    fire,
    legs,
    newTrack,
    P,
    pageOf,
    pressEscape,
    routePage,
    waypoints,
} from '@/test/map-events';
import { A, B, badge, C, D, line, pendingLeg, render, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import { TRACK_LINES } from '@/tracks/style';
import { EDIT_PREVIEW } from './edit-style';

// The route editor in App: start and end of the edit, drawing by clicks. Test names are scenarios of the specs
// route-editing, routing and tracks.

setupApp();

describe('Начало и конец редактирования', () => {
    test('Начать редактирование', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`, undefined, undefined, {
            routePage: true,
            tracksOpen: false,
        });
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
        await routePage().getByRole('button', { name: 'Edit', exact: true }).click();
        await expect.element(editPanel()).toBeVisible();
        await expect.element(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
        await expect.element(page.getByRole('button', { name: 'Redo' })).toBeDisabled();
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        // the page gives its place to the editor row
        await expect.element(routePage()).not.toBeInTheDocument();
    });

    test('Клик по линии не начинает редактирование', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`);
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
        await click(map, D);
        await expect.element(routePage()).not.toBeInTheDocument();
        await click(map, B);
        // the click opens the page of the route
        await expect.element(pageOf('Walk')).toBeVisible();
        await expect.element(editPanel()).not.toBeInTheDocument();
        expect(waypoints(map)).toHaveLength(0);
    });

    test('Закончить редактирование', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`);
        await editTrack(map, B);
        await click(map, D);
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.poll(() => waypoints(map)).toHaveLength(0);
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
        // the page of the route has the numbers and «Share»
        await expect.element(pageOf('Walk')).toBeVisible();
    });

    test('Клик по линии другого трека', async () => {
        const OTHER = P(41.684, 44.79);
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}/${line('Other', [D, OTHER])}`);
        await editTrack(map, B);
        // the page moved the map to its route
        map.jumpTo({ center: [B.lng, B.lat], zoom: 12 });
        await click(map, P((D.lat + OTHER.lat) / 2, (D.lng + OTHER.lng) / 2));
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.element(pageOf('Other')).toBeVisible();
        await expect.poll(() => waypoints(map)).toHaveLength(0);
    });

    test('Пустой новый трек', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A]);
        pressEscape();
        pressEscape();
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
    });
});

describe('Клик при рисовании', () => {
    test('Несколько кликов подряд', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B, C]);
        // all three waypoints at once, the legs wait
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        expect(router.live()).toHaveLength(2);
        router.live()[1].resolve([P(41.6915, 44.7875)]);
        router.live()[0].resolve([P(41.6885, 44.7825)]);
        await expect.poll(() => legs(map)).toHaveLength(2);
    });

    test('Ожидание маршрута', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        // running dots between the waypoints, no line of the leg yet, the badge at the pointer shows the wait
        await expect.element(badge()).toBeInTheDocument();
        await expect.element(pendingLeg()).toBeInTheDocument();
        expect(legs(map)).toHaveLength(0);
        // the dots go from the first waypoint to the second: the ends are on the straight line between them
        const from = map.project([A.lng, A.lat]);
        const to = map.project([B.lng, B.lat]);
        const dots = pendingLeg().element().querySelector('line') as SVGLineElement;
        const start = { x: dots.x1.baseVal.value, y: dots.y1.baseVal.value };
        const end = { x: dots.x2.baseVal.value, y: dots.y2.baseVal.value };
        expect(Math.hypot(start.x - from.x, start.y - from.y)).toBeLessThan(12);
        expect(Math.hypot(end.x - to.x, end.y - to.y)).toBeLessThan(12);
        // the end of the edit does not cancel the request: the dots and the badge wait until the leg is routed
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await expect.poll(() => page.getByRole('button', { name: 'Done, finish editing' }).query()).toBeNull();
        fire(map, 'mousemove', C);
        await expect.element(badge()).toBeInTheDocument();
        await expect.element(pendingLeg()).toBeInTheDocument();
        expect(features(map, TRACK_LINES)).toHaveLength(0);
        router.live()[0].resolve([]);
        // the response came after the edit: the track layer draws the leg now
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
        await expect.element(badge()).not.toBeInTheDocument();
        await expect.element(pendingLeg()).not.toBeInTheDocument();
    });

    test('Клик по пунктиру', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        pressEscape();
        await expect.element(editPanel()).not.toHaveAttribute('data-drawing');
        await expect.element(pendingLeg()).toBeInTheDocument();
        // the middle of the waiting leg is a click past the line: it ends the edit, as a click on the gap did. No
        // point is inserted, and the request stays
        await click(map, P((A.lat + B.lat) / 2, (A.lng + B.lng) / 2));
        await expect.element(editPanel()).not.toBeInTheDocument();
        expect(router.calls).toHaveLength(1);
        expect(router.live()).toHaveLength(1);
        await expect.element(pendingLeg()).toBeInTheDocument();
    });

    test('Length while a leg waits', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        const length = page.getByTestId('edit-length');
        await expect.element(page.getByText('≈')).toBeInTheDocument();
        await expect.element(length.element().parentElement as HTMLElement).toHaveAttribute('data-approximate');
        router.live()[0].resolve([]);
        await expect.element(page.getByText('≈')).not.toBeInTheDocument();
        await expect.element(length.element().parentElement as HTMLElement).not.toHaveAttribute('data-approximate');
    });

    test('Курсор рисования во время ожидания', async () => {
        const { map } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(badge()).toBeInTheDocument();
        expect(map.getCanvas().style.cursor).toContain('data:image/svg+xml');
        expect(map.getCanvas().style.cursor).toContain('crosshair');
    });

    test('резинка от последней точки к курсору', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A]);
        fire(map, 'mousemove', B);
        await expect
            .poll(() => features<LineString>(map, EDIT_PREVIEW).map((f) => f.geometry.type))
            .toEqual(['LineString']);
    });

    test('Alt-клик', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A]);
        await click(map, B, { altKey: true });
        await expect.poll(() => legs(map)).toHaveLength(1);
        expect(router.calls).toHaveLength(0);
    });
});
