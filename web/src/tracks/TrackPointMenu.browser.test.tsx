import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import {
    chooseFromMenu,
    click,
    menuItems,
    near,
    newTrack,
    pressEscape,
    rightClick,
    waypoints,
} from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { setupApp } from '@/test/setup-app';
import { ELSEWHERE, FAR, nameField, names, pointLink, points, render, SPOT } from '@/test/track-points';
import { saveNktk } from './nktk';

// The menu of a track point (spec tracks, «Меню точки трека»); the clipboard is the writeClipboard prop. Test names are
// scenarios of the spec.

setupApp();

describe('Меню точки трека', () => {
    test('меню по клику: название и пункты', async () => {
        const { map } = await render(pointLink);
        await click(map, SPOT);
        expect(await menuItems()).toEqual(['Rename', 'Move', 'Copy coordinates', 'Delete']);
        await expect.element(page.getByTestId('map-menu').getByText('Spring', { exact: true })).toBeVisible();
    });

    test('правый клик тоже открывает меню', async () => {
        const { map } = await render(pointLink);
        await rightClick(map, SPOT);
        expect(await menuItems()).toContain('Copy coordinates');
    });

    test('Переименовать точку', async () => {
        const { map } = await render(pointLink);
        await click(map, SPOT);
        await chooseFromMenu('Rename');
        await expect.element(nameField()).toHaveValue('Spring');
        await nameField().fill('Pass');
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => names(map)).toEqual(['Pass']);
    });

    test('Переместить точку', async () => {
        const { map } = await render(pointLink);
        await click(map, SPOT);
        await chooseFromMenu('Move');
        await expect.element(page.getByText('Click map to move Spring')).toBeVisible();
        await click(map, ELSEWHERE);
        await expect.poll(() => near(points(map)[0].at, ELSEWHERE)).toBe(true);
        await expect.element(page.getByTestId('point-panel')).not.toBeInTheDocument();
    });

    test('перенос отменяется Escape', async () => {
        const { map } = await render(pointLink);
        await click(map, SPOT);
        await chooseFromMenu('Move');
        pressEscape();
        await expect.element(page.getByTestId('point-panel')).not.toBeInTheDocument();
        await click(map, ELSEWHERE);
        expect(near(points(map)[0].at, SPOT)).toBe(true);
    });

    test('Скопировать координаты', async () => {
        const copied: string[] = [];
        const { map } = await render(pointLink, {
            writeClipboard: async (text) => {
                copied.push(await text);
            },
        });
        await click(map, SPOT);
        await chooseFromMenu('Copy coordinates');
        await expect.poll(() => copied).toEqual(['41.69123 44.78123']);
        await expect.element(page.getByText('Coordinates copied')).toBeVisible();
    });

    test('Удалить точку', async () => {
        const autosave = memoryAutosave();
        const track = saveNktk({
            name: 'Walk',
            segments: [],
            points: [
                { ...SPOT, name: 'Spring' },
                { ...FAR, name: 'Camp' },
            ],
        });
        const { map } = await render(`&nktk=${track}`, { autosave });
        await click(map, SPOT);
        await chooseFromMenu('Delete');
        await expect.poll(() => names(map)).toEqual(['Camp']);
        await cleanup();
        await new Promise((resolve) => setTimeout(resolve, 50));
        const reloaded = await render('', { autosave });
        await expect.poll(() => names(reloaded.map)).toEqual(['Camp']);
    });

    test('при рисовании клик по точке трека ставит опорную точку', async () => {
        const { map } = await render(pointLink);
        await newTrack(map, [ELSEWHERE, SPOT]);
        expect(waypoints(map)).toHaveLength(2);
        await expect.element(page.getByTestId('map-menu')).not.toBeInTheDocument();
    });
});
