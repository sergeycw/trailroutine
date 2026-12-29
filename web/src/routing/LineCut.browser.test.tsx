import type { LineString } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { bend, fakeRouter } from '@/test/fake-router';
import { drawABC, link, OTHER, render, segmentsOnMap, states, Z } from '@/test/line-tools';
import {
    chooseFromMenu,
    click,
    editPanel,
    editTrack,
    features,
    fire,
    idle,
    key,
    legs,
    near,
    newTrack,
    P,
    pressEscape,
    rightClick,
    waypoints,
} from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { A, B, C, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import type { LatLng } from '@/tracks/model';
import { EDIT_PREVIEW } from './edit-style';

// Cut, Shortcut, the hint of the choice on the map, the route markup after them. Test names are scenarios of the spec
// route-editing (design add-web-line-tools).

setupApp();

const unrouted = (map: MaplibreMap) => legs(map).map((leg) => leg.properties?.unrouted);

// the choice hint stands above the point at, in the center, the gap to the point is not more than 20 px
async function hintAbove(map: MaplibreMap, at: LatLng) {
    const hint = page.getByTestId('tool-hint');
    await expect.element(hint).toBeVisible();
    const box = hint.element().getBoundingClientRect();
    const rect = map.getContainer().getBoundingClientRect();
    const p = map.project([at.lng, at.lat]);
    const x = rect.left + p.x;
    const y = rect.top + p.y;
    const centered = Math.abs((box.left + box.right) / 2 - x) <= 2;
    return centered && box.bottom <= y && y - box.bottom <= 20;
}

async function lengthText() {
    return (await page.getByTestId('track-length').first().element().textContent) ?? '';
}

describe('Разрез отрезка', () => {
    test('Разрез в опорной точке', async () => {
        const { map } = await render();
        await drawABC(map);
        await rightClick(map, B);
        await chooseFromMenu('Cut');
        // the first half A–B is edited, routed
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(near(waypoints(map)[1], B)).toBe(true);
        expect(states(map)).toEqual(['routed']);
        await expect.element(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(2);
    });

    test('Разрез посреди маршрута', async () => {
        const { map } = await render();
        await drawABC(map);
        const before = await lengthText();
        const [corner] = bend(A, B);
        await rightClick(map, corner);
        await chooseFromMenu('Cut');
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(near(waypoints(map)[0], A)).toBe(true);
        expect(states(map)).toEqual(['routed']);
        expect(await lengthText()).toBe(before);
    });
});

describe('Срез участка', () => {
    test('Enter отменяет выбор', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}`);
        await editTrack(map, Z[1]);
        await rightClick(map, Z[1]);
        await chooseFromMenu('Shortcut');
        key({ key: 'Enter', code: 'Enter' });
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
        await click(map, Z[3]);
        expect(waypoints(map)).toHaveLength(5);
    });

    test('Срезать петлю', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}`);
        await editTrack(map, Z[1]);
        await rightClick(map, Z[1]);
        await chooseFromMenu('Shortcut');
        await expect.element(page.getByText('Click the line where the shortcut ends')).toBeVisible();
        // the highlight: the part to remove is red, the choice line is green
        fire(map, 'mousemove', Z[3]);
        await expect
            .poll(() => features<LineString>(map, EDIT_PREVIEW).map((f) => f.properties?.color))
            .toEqual(['#e11d48', '#16a34a']);
        await click(map, Z[3]);
        await expect.poll(() => waypoints(map)).toHaveLength(4);
        expect(near(waypoints(map)[1], Z[1]) && near(waypoints(map)[2], Z[3])).toBe(true);
        key({ key: 'z', code: 'KeyZ', metaKey: true });
        await expect.poll(() => waypoints(map)).toHaveLength(5);
    });

    test('Срез из середины маршрута', async () => {
        const { map } = await render();
        await drawABC(map);
        const [corner] = bend(A, B);
        await rightClick(map, corner);
        await chooseFromMenu('Shortcut');
        await click(map, C);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        // from A to the start point: routed, from the start point to C: straight
        expect(states(map)).toEqual(['routed', 'straight']);
        expect(near(waypoints(map)[1], corner)).toBe(true);
    });

    test('клик, после которого удалять нечего, выбор не заканчивает; клик мимо — отмена', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}`);
        await editTrack(map, Z[1]);
        await rightClick(map, Z[1]);
        await chooseFromMenu('Shortcut');
        await click(map, Z[2]);
        expect(waypoints(map)).toHaveLength(5);
        await expect.element(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
        await click(map, P(41.694, 44.79));
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
        expect(waypoints(map)).toHaveLength(5);
    });
});

describe('Подсказка выбора на карте', () => {
    test('Подсказка у конца линии', async () => {
        // a view centered on the end: at the edge, the hint would press to the margin and stand off the point center
        const { map } = await render(
            `#m=15/${Z[4].lat}/${Z[4].lng}&nktk=${link('Zigzag', [Z])}/${link('Other', [OTHER])}`,
        );
        await editTrack(map, Z[4]);
        // the page of the track moved the map to the whole track
        map.jumpTo({ center: [Z[4].lng, Z[4].lat], zoom: 14 });
        await rightClick(map, Z[4]);
        await chooseFromMenu('Join');
        await expect.element(page.getByTestId('tool-hint')).toHaveTextContent('Click a track line to join it');
        expect(await hintAbove(map, Z[4])).toBe(true);
        // on the map, not in the editor row
        expect(editPanel().getByText('Click a track line to join it').query()).toBeNull();
        pressEscape();
        await expect.element(page.getByTestId('tool-hint')).not.toBeInTheDocument();
    });

    test('Подсказка у места начала', async () => {
        const { map } = await render(`#m=15/${Z[1].lat}/${Z[1].lng}&nktk=${link('Zigzag', [Z])}`);
        await editTrack(map, Z[1]);
        await rightClick(map, Z[1]);
        await chooseFromMenu('Shortcut');
        await expect.element(page.getByTestId('tool-hint')).toHaveTextContent('Click the line where the shortcut ends');
        expect(await hintAbove(map, Z[1])).toBe(true);
        await click(map, Z[3]);
        await expect.poll(() => waypoints(map)).toHaveLength(4);
        await expect.element(page.getByTestId('tool-hint')).not.toBeInTheDocument();
    });
});

describe('Разметка маршрута после правки линии', () => {
    test('Перезагрузка после разреза', async () => {
        const autosave = memoryAutosave();
        const first = await render(VIEW, fakeRouter({ auto: true }), { autosave });
        await drawABC(first.map);
        await rightClick(first.map, B);
        await chooseFromMenu('Cut');
        await expect.poll(() => waypoints(first.map)).toHaveLength(2);
        await cleanup();
        await new Promise((resolve) => setTimeout(resolve, 50));
        const { map } = await render(VIEW, fakeRouter({ auto: true }), { autosave });
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(2);
        for (const corner of [bend(A, B)[0], bend(B, C)[0]]) {
            await editTrack(map, corner);
            await expect.poll(() => waypoints(map)).toHaveLength(2);
            expect(states(map)).toEqual(['routed']);
            pressEscape();
            await expect.element(editPanel()).not.toBeInTheDocument();
        }
    });

    test('Отрезок, ждавший маршрута, после разреза — непроложенный', async () => {
        const router = fakeRouter();
        const { map } = await render(VIEW, router);
        await newTrack(map, [A, B, C]);
        pressEscape();
        await rightClick(map, B);
        await chooseFromMenu('Cut');
        await expect.poll(() => unrouted(map)).toEqual([true]);
        expect(router.live()).toHaveLength(0);
        await idle(map);
    });
});
