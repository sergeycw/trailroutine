import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { bend } from '@/test/fake-router';
import { drawABC, link, OTHER, render, rows, segmentsOnMap, states, Z } from '@/test/line-tools';
import {
    chooseFromMenu,
    drag,
    editPanel,
    editTrack,
    key,
    longPress,
    mapMenu,
    menuItems,
    near,
    P,
    pageOf,
    rightClick,
    tap,
    waypoints,
} from '@/test/map-events';
import { AUTO_ACTIONS, openTracks, reduceMotion } from '@/test/render-app';
import { A, B, C, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import type { LatLng } from '@/tracks/model';

// The waypoint and line menu on the map: which menu opens, delete, reverse, new track from a segment. Test names are
// scenarios of the spec route-editing (design add-web-line-tools).

setupApp();

const SEGMENT_MENU = ['Delete segment', 'New track from segment', 'Show elevation profile for segment'];

describe('Меню опорной точки и линии', () => {
    test('Меню средней точки', async () => {
        const { map } = await render();
        await drawABC(map);
        await rightClick(map, B);
        expect(await menuItems()).toEqual(['Cut', 'Reverse', 'Shortcut', 'Delete point', ...SEGMENT_MENU]);
    });

    test('Меню крайней точки', async () => {
        const { map } = await render();
        await drawABC(map);
        await rightClick(map, C);
        const items = await menuItems();
        expect(items).toContain('Join');
        expect(items).not.toContain('Cut');
    });

    test('Меню линии вне редактирования', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Zigzag', [Z])}/${link('Other', [OTHER])}`);
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(2);
        await rightClick(map, P((OTHER[0].lat + OTHER[1].lat) / 2, (OTHER[0].lng + OTHER[1].lng) / 2));
        await expect.element(pageOf('Other')).toBeVisible();
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.element(mapMenu()).not.toBeInTheDocument();
    });

    test('Меню другого отрезка редактируемого трека', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Two', [Z, OTHER])}`);
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(2);
        // The change of the segment moves the map again (MapEditor, the pan from under the sheet). Without animation
        // the line is no longer at the pointer when the editor looks for the target of the menu, and no menu opens
        await reduceMotion(false);
        await editTrack(map, Z[1]);
        await rightClick(map, P((OTHER[0].lat + OTHER[1].lat) / 2, (OTHER[0].lng + OTHER[1].lng) / 2));
        expect(await menuItems()).toEqual(['Cut', 'Reverse', 'Shortcut', ...SEGMENT_MENU]);
        // the edit moved to that segment
        expect(waypoints(map)).toHaveLength(3);
    });

    test('Долгое нажатие', async () => {
        const { map } = await render();
        await drawABC(map);
        await longPress(map, B);
        expect(await menuItems()).toContain('Delete point');
        expect(near(waypoints(map)[1], B)).toBe(true);
    });

    test('долгое нажатие на линии — меню линии, точка не вставляется; тап по линии — вставка', async () => {
        const { map } = await render();
        await drawABC(map);
        const [corner] = bend(A, B);
        await longPress(map, corner);
        expect(await menuItems()).toEqual(['Cut', 'Reverse', 'Shortcut', ...SEGMENT_MENU]);
        expect(waypoints(map)).toHaveLength(3);
        // Escape in the menu closes only the menu: the focus is in it, the editor keys do not work there
        await userEvent.keyboard('{Escape}');
        await expect.element(mapMenu()).not.toBeInTheDocument();
        await expect.element(editPanel()).toBeVisible();
        await tap(map, corner);
        await expect.poll(() => waypoints(map)).toHaveLength(4);
    });
});

describe('Удаление опорной точки из меню', () => {
    test('Удалить точку из меню', async () => {
        const { map, router } = await render();
        await drawABC(map);
        await rightClick(map, B);
        await chooseFromMenu('Delete point');
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        // A–C is routed with the activity of the neighbor leg
        expect(router.calls.at(-1)?.activity.id).toBe('hiking');
        expect(near(router.calls.at(-1)?.from as LatLng, A) && near(router.calls.at(-1)?.to as LatLng, C)).toBe(true);
        key({ key: 'z', code: 'KeyZ', metaKey: true });
        await expect.poll(() => waypoints(map)).toHaveLength(3);
    });
});

describe('Разворот отрезка', () => {
    test('Развернуть отрезок', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Two', [Z, OTHER])}`);
        await editTrack(map, Z[1]);
        await rightClick(map, Z[1]);
        await chooseFromMenu('Reverse');
        await expect.poll(() => near(waypoints(map)[0], Z[4])).toBe(true);
        await expect.element(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await editTrack(map, OTHER[1]);
        expect(near(waypoints(map)[0], OTHER[0])).toBe(true);
    });

    test('проложенный отрезок остаётся проложенным', async () => {
        const { map } = await render();
        await drawABC(map);
        await rightClick(map, B);
        await chooseFromMenu('Reverse');
        await expect.poll(() => near(waypoints(map)[0], C)).toBe(true);
        expect(states(map)).toEqual(['routed', 'routed']);
    });
});

describe('Удаление и вынос отрезка', () => {
    test('Удалить отрезок', async () => {
        const { map } = await render(`${VIEW}&nktk=${link('Two', [Z, OTHER])}`);
        await editTrack(map, Z[1]);
        await rightClick(map, Z[1]);
        await chooseFromMenu('Delete segment');
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.poll(() => segmentsOnMap(map)).toHaveLength(1);
        await openTracks();
        await expect.element(rows()).toHaveLength(1);
    });

    test('Новый трек из отрезка', async () => {
        const { map, router } = await render();
        await drawABC(map);
        await rightClick(map, B);
        await chooseFromMenu('New track from segment');
        await expect.element(editPanel()).toBeVisible();
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await openTracks();
        await expect.element(rows()).toHaveLength(2);
        await expect.element(rows().nth(1)).toHaveAttribute('data-track', 'New track');
        // the source track is removed, routing is off: a drag of a waypoint of the copy routes its leg again with its
        // own activity, so the markup is copied
        await page.getByRole('button', { name: AUTO_ACTIONS }).click();
        await page.getByRole('menuitem', { name: 'Delete' }).click();
        await expect.element(rows()).toHaveLength(1);
        await page.getByRole('button', { name: /^Routing/ }).click();
        await page.getByRole('menuitemradio', { name: 'Off: straight lines' }).click();
        const calls = router.calls.length;
        await editTrack(map, A);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        expect(states(map)).toEqual(['routed', 'routed']);
        await drag(map, A, P(41.6865, 44.779));
        await expect.poll(() => router.calls.length).toBe(calls + 1);
        expect(router.calls.at(-1)?.activity.id).toBe('hiking');
    });
});
