import type { LineString } from 'geojson';
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import {
    click,
    dblclick,
    drag,
    editPanel,
    editTrack,
    features,
    fire,
    idle,
    key,
    near,
    newTrack,
    P,
    pressEscape,
    waypoints,
} from '@/test/map-events';
import { A, B, C, D, line, render, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import { TRACK_LINES } from '@/tracks/style';
import { EDIT_PREVIEW } from './edit-style';

// Waypoints of the edited line on the map: drag, delete, insert, continue, undo and redo. Test names are scenarios of
// the specs route-editing and routing.

setupApp();

describe('Перетаскивание опорной точки', () => {
    test('Точка между двумя отрезками', async () => {
        const { map, router } = await render(VIEW, fakeRouter({ auto: true }), 'hiking');
        await newTrack(map, [A, B, C]);
        pressEscape();
        const moved = P(41.6915, 44.783);
        await drag(map, B, moved);
        await expect.poll(() => router.calls.length).toBe(4);
        const [toMoved, fromMoved] = router.calls.slice(-2);
        expect(near(toMoved.from, A) && near(toMoved.to, moved)).toBe(true);
        expect(near(fromMoved.from, moved) && near(fromMoved.to, C)).toBe(true);
    });

    test('Route preview during a drag', async () => {
        const { map, router } = await render(VIEW, fakeRouter({ auto: true }), 'hiking');
        await newTrack(map, [A, B, C]);
        pressEscape();
        const routed = router.calls.length;
        const moved = P(41.6915, 44.783);
        fire(map, 'mousemove', B);
        fire(map, 'mousedown', B);
        fire(map, 'mousemove', moved);
        // the pointer rests: both neighbour legs are routed for the preview, the line itself is not
        await expect.poll(() => router.previews.length, { timeout: 3000 }).toBe(2);
        const [toMoved, fromMoved] = router.previews;
        expect(near(toMoved.from, A) && near(toMoved.to, moved)).toBe(true);
        expect(near(fromMoved.from, moved) && near(fromMoved.to, C)).toBe(true);
        expect(router.calls.length).toBe(routed);
        // the preview draws the routed legs: the bend of the fake router is a third point of each line
        await expect
            .poll(() =>
                features<LineString>(map, EDIT_PREVIEW)
                    .filter((f) => f.geometry.type === 'LineString')
                    .map((f) => f.geometry.coordinates.length),
            )
            .toEqual([3, 3]);
        fire(map, 'mouseup', moved);
        fire(map, 'click', moved);
        await expect.poll(() => router.calls.length).toBe(routed + 2);
        expect(router.previews).toHaveLength(2);
    });

    test('ответ роутера во время перетаскивания его не отменяет', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B, C]);
        pressEscape();
        // both legs pass the crossroads J ≈ 8 m from B: when the second leg is routed, B moves to J (a spur at a turn)
        const J = P(B.lat, B.lng - 0.0001);
        router.live()[0].resolve([J]);
        await idle(map);
        const moved = P(41.6915, 44.783);
        fire(map, 'mousemove', B);
        fire(map, 'mousedown', B);
        fire(map, 'mousemove', P((B.lat + moved.lat) / 2, (B.lng + moved.lng) / 2));
        router.live()[0].resolve([J, P(41.6915, 44.785)]);
        await expect.poll(() => router.live()).toHaveLength(0);
        fire(map, 'mousemove', moved);
        fire(map, 'mouseup', moved);
        fire(map, 'click', moved);
        await expect.poll(() => router.calls.length).toBe(4);
        const [toMoved, fromMoved] = router.calls.slice(-2);
        expect(near(toMoved.to, moved) && near(fromMoved.from, moved)).toBe(true);
    });
});

describe('Удаление опорной точки двойным кликом', () => {
    test('Удаление средней точки', async () => {
        const { map, router } = await render(VIEW, fakeRouter({ auto: true }), 'hiking');
        await newTrack(map, [A, B, C]);
        pressEscape();
        await dblclick(map, B);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        const last = router.calls.at(-1);
        expect(last && near(last.from, A) && near(last.to, C)).toBe(true);
    });
});

describe('Вставка опорной точки на линию', () => {
    test('Вставка с перетаскиванием', async () => {
        const { map, router } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`, fakeRouter({ auto: true }));
        await editTrack(map, B);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        const target = P(41.6905, 44.7835);
        await drag(map, B, target);
        // a waypoint appeared, after the release the neighbor straight legs stayed straight
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        expect(near(waypoints(map)[1], target)).toBe(true);
        expect(router.calls).toHaveLength(0);
        // insertion and drag are one history step
        await page.getByRole('button', { name: 'Undo' }).click();
        await expect.poll(() => waypoints(map)).toHaveLength(2);
    });
});

describe('Undo и redo', () => {
    test('Кнопки Undo и Redo', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        await page.getByRole('button', { name: 'Undo' }).click();
        await expect.poll(() => waypoints(map)).toHaveLength(1);
        await expect.element(page.getByRole('button', { name: 'Redo' })).toBeEnabled();
        await page.getByRole('button', { name: 'Redo' }).click();
        await expect.poll(() => waypoints(map)).toHaveLength(2);
    });

    test('Отмена клика', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        key({ code: 'KeyZ', key: 'z', metaKey: true });
        await expect.poll(() => waypoints(map)).toHaveLength(1);
        key({ code: 'KeyZ', key: 'Z', metaKey: true, shiftKey: true });
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        key({ code: 'KeyZ', key: 'z', ctrlKey: true });
        await expect.poll(() => waypoints(map)).toHaveLength(1);
        key({ code: 'KeyY', key: 'y', ctrlKey: true });
        await expect.poll(() => waypoints(map)).toHaveLength(2);
    });

    test('Хоткей в поле ввода', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        const input = page.getByRole('textbox', { name: 'Track name' }).element();
        key({ code: 'KeyZ', key: 'z', metaKey: true }, input);
        await idle(map);
        expect(waypoints(map)).toHaveLength(2);
    });
});

describe('Продолжение линии с любого конца', () => {
    test('Конец рисования', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        pressEscape();
        await click(map, C);
        // a map click past the line without drawing ends editing, there is no new point
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
        expect(features<LineString>(map, TRACK_LINES)[0].geometry.coordinates).toHaveLength(2);
    });

    test('Дорисовать с начала', async () => {
        // the middle point is off the line: an nktk polyline is simplified, and a point on the line would disappear
        const { map, router } = await render(
            `${VIEW}&nktk=${line('Walk', [A, P(41.692, 44.783), C])}`,
            fakeRouter(),
            'gravel',
        );
        await editTrack(map, P(41.6895, 44.7815));
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        await click(map, A);
        await expect.element(editPanel()).toHaveAttribute('data-drawing');
        await click(map, D);
        await expect.poll(() => waypoints(map)).toHaveLength(4);
        expect(near(waypoints(map)[0], D)).toBe(true);
        expect(router.calls[0].activity.id).toBe('gravel');
        expect(near(router.calls[0].from, D) && near(router.calls[0].to, A)).toBe(true);
    });
});

describe('гонки и фокус', () => {
    test('быстрый клик по только что поставленной точке заканчивает рисование, а не ставит дубль', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A]);
        // without a wait for a frame: the point B did not get to the paint yet
        for (let i = 0; i < 2; i++) {
            for (const type of ['mousemove', 'mousedown', 'mouseup', 'click']) {
                fire(map, type, B);
            }
        }
        await expect.element(editPanel()).not.toHaveAttribute('data-drawing');
        expect(waypoints(map)).toHaveLength(2);
    });

    test('Enter на кнопке Undo в фокусе нажимает её, а не заканчивает рисование', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        const undo = page.getByRole('button', { name: 'Undo' }).element() as HTMLButtonElement;
        undo.focus();
        key({ key: 'Enter', code: 'Enter' }, undo);
        await expect.element(editPanel()).toHaveAttribute('data-drawing');
    });

    test('Escape, закрывающий меню прокладки, рисование не заканчивает', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A]);
        // the routing button is both in the list header and in the editor of the top row: here, the one in the editor
        await page
            .getByTestId('edit-panel')
            .getByRole('button', { name: /^Routing/ })
            .click();
        await expect.element(page.getByRole('menuitemradio', { name: 'Hiking' })).toBeVisible();
        await userEvent.keyboard('{Escape}');
        await expect.element(page.getByRole('menuitemradio', { name: 'Hiking' })).not.toBeInTheDocument();
        await expect.element(editPanel()).toHaveAttribute('data-drawing');
    });
});
