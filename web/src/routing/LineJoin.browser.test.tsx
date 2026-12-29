import type { LineString } from 'geojson';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { drawABC, link, OTHER, render, rows, segmentsOnMap, states, Z } from '@/test/line-tools';
import {
    chooseFromMenu,
    click,
    editPanel,
    editTrack,
    features,
    finishEdit,
    fire,
    near,
    P,
    pageOf,
    pressEscape,
    rightClick,
    waypoints,
} from '@/test/map-events';
import { AUTO_ACTIONS, openTracks } from '@/test/render-app';
import { A, C, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import { EDIT_PREVIEW } from './edit-style';

// Join of the segments. Test names are scenarios of the spec route-editing (design add-web-line-tools).

setupApp();

describe('Склейка отрезков', () => {
    test('Склеить с отрезком другого трека', async () => {
        const { map, router } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}/${link('Other', [OTHER])}`);
        await expect.element(rows()).toHaveLength(2);
        await editTrack(map, Z[4]);
        await rightClick(map, Z[4]);
        await chooseFromMenu('Join');
        await expect.element(page.getByText('Click a track line to join it')).toBeVisible();
        // the cursor over the line Other near its end: the choice line is green and snaps to the end
        const nearEnd = P((OTHER[1].lat + OTHER[2].lat) / 2, (OTHER[1].lng + OTHER[2].lng) / 2);
        fire(map, 'mousemove', nearEnd);
        await expect
            .poll(() => features<LineString>(map, EDIT_PREVIEW).map((f) => f.properties?.color))
            .toEqual(['#16a34a']);
        await click(map, nearEnd);
        await expect.poll(() => waypoints(map)).toHaveLength(8);
        expect(near(waypoints(map)[5], OTHER[2])).toBe(true);
        expect(near(waypoints(map)[7], OTHER[0])).toBe(true);
        // the seam C–E goes to the router with the current activity; the joined parts were straight lines
        await expect.poll(() => router.calls.length).toBe(1);
        expect(near(router.calls[0].from, Z[4]) && near(router.calls[0].to, OTHER[2])).toBe(true);
        expect(router.calls[0].activity.id).toBe('hiking');
        // the choice is over (Cancel changed to the check mark), the edit continues without drawing
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
        await expect.element(editPanel()).not.toHaveAttribute('data-drawing');
        // the other track stays in the list
        await finishEdit();
        await openTracks();
        await expect.element(rows()).toHaveLength(2);
    });

    test('Стык без прокладки', async () => {
        const { map, router } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}/${link('Other', [OTHER])}`);
        await editTrack(map, Z[4]);
        await editPanel()
            .getByRole('button', { name: /^Routing/ })
            .click();
        await page.getByRole('menuitemradio', { name: 'Off: straight lines' }).click();
        await rightClick(map, Z[4]);
        await chooseFromMenu('Join');
        await click(map, P((OTHER[1].lat + OTHER[2].lat) / 2, (OTHER[1].lng + OTHER[2].lng) / 2));
        await expect.poll(() => waypoints(map)).toHaveLength(8);
        expect(router.calls).toHaveLength(0);
        expect(states(map)).not.toContain('pending');
    });

    test('Склеить отрезки одного трека', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Two', [Z, OTHER])}`);
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(2);
        await editTrack(map, Z[0]);
        await rightClick(map, Z[0]);
        await chooseFromMenu('Join');
        await click(map, OTHER[0]);
        await expect.poll(() => waypoints(map)).toHaveLength(8);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(1);
    });

    test('Отмена выбора', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}/${link('Other', [OTHER])}`);
        await editTrack(map, Z[4]);
        await rightClick(map, Z[4]);
        await chooseFromMenu('Join');
        fire(map, 'mousemove', P(41.684, 44.79));
        await expect.poll(() => features<LineString>(map, EDIT_PREVIEW)).toHaveLength(1);
        pressEscape();
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
        expect(features<LineString>(map, EDIT_PREVIEW)).toHaveLength(0);
        // a click on the line of another track is now not a join: the edit ends, and that track is selected
        await click(map, OTHER[1]);
        await expect.element(pageOf('Other')).toBeVisible();
        expect(waypoints(map)).toHaveLength(0);
    });
});

describe('Склейка отрезков: отмена', () => {
    test('клик мимо линий отменяет выбор', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}/${link('Other', [OTHER])}`);
        await editTrack(map, Z[4]);
        await rightClick(map, Z[4]);
        await chooseFromMenu('Join');
        await click(map, P(41.684, 44.79));
        await expect.element(page.getByRole('button', { name: 'Done, finish editing' })).toBeVisible();
        expect(waypoints(map)).toHaveLength(5);
        await finishEdit();
        await openTracks();
        await expect.element(rows()).toHaveLength(2);
    });

    test('склейка проложенных частей: отрезки маршрута остаются проложенными', async () => {
        const { map } = await render();
        await drawABC(map);
        // the second segment of the same track: D–E, routed
        const D = P(41.686, 44.786);
        const E = P(41.684, 44.79);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await openTracks();
        await page.getByRole('button', { name: AUTO_ACTIONS }).click();
        await page.getByRole('menuitem', { name: 'Add segment' }).click();
        await click(map, D);
        await click(map, E);
        await expect.poll(() => states(map)).toEqual(['routed']);
        pressEscape();
        pressEscape();
        await editTrack(map, A);
        await rightClick(map, C);
        await chooseFromMenu('Join');
        await click(map, D);
        await expect.poll(() => waypoints(map)).toHaveLength(5);
        // the seam C–D is routed with the current activity at once
        await expect.poll(() => states(map)).toEqual(['routed', 'routed', 'routed', 'routed']);
        // the longest path of the file: 3 s on a fast Mac, more than the common 15 s on a busy CI runner
    }, 45_000);
});
