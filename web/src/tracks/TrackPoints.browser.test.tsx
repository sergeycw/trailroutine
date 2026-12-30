import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { chooseFromMenu, click, editPanel, near, newTrack, P, pressEscape } from '@/test/map-events';
import { setupApp } from '@/test/setup-app';
import {
    confirmName,
    ELSEWHERE,
    FAR,
    nameField,
    names,
    pointLink,
    points,
    render,
    SPOT,
    trackMenu,
} from '@/test/track-points';
import { saveNktk } from './nktk';

// Adding of track points and the name field at the point (spec tracks, «Добавление точек трека»). Test names are
// scenarios of the spec.

setupApp();

describe('Добавление точек трека', () => {
    test('Поставить две точки', async () => {
        const { map } = await render(pointLink);
        await expect.poll(() => names(map)).toEqual(['Spring']);
        await trackMenu('Spring', 'Add point');
        await expect.element(page.getByTestId('point-panel')).toBeVisible();
        await click(map, ELSEWHERE);
        await expect.element(nameField()).toHaveValue('001');
        await page.getByRole('button', { name: 'Save' }).click();
        await click(map, FAR);
        await expect.element(nameField()).toHaveValue('002');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect.poll(() => names(map)).toEqual(['Spring', '001', '002']);
        expect(near(points(map)[1].at, ELSEWHERE) && near(points(map)[2].at, FAR)).toBe(true);
        pressEscape();
        await expect.element(page.getByTestId('point-panel')).not.toBeInTheDocument();
        await click(map, P(41.689, 44.786));
        expect(names(map)).toHaveLength(3);
    });

    test('Своё название', async () => {
        const { map } = await render(pointLink);
        await trackMenu('Spring', 'Add point');
        await click(map, ELSEWHERE);
        await confirmName(map, 'Camp');
        await expect.poll(() => names(map)).toEqual(['Spring', 'Camp']);
    });

    test('Номер после наибольшего', async () => {
        const track = saveNktk({
            name: 'Walk',
            segments: [],
            points: [
                { ...ELSEWHERE, name: '003' },
                { ...FAR, name: 'Spring' },
            ],
        });
        const { map } = await render(`&nktk=${track}`);
        await trackMenu('Walk', 'Add point');
        await click(map, SPOT);
        await expect.element(nameField()).toHaveValue('004');
    });

    test('постановка делает скрытый трек видимым', async () => {
        const { map } = await render(pointLink);
        await page.getByRole('checkbox', { name: 'Show Spring' }).click();
        await expect.poll(() => names(map)).toEqual([]);
        await trackMenu('Spring', 'Add point');
        await expect.poll(() => names(map)).toEqual(['Spring']);
        // the list hides while points are added and comes back after them
        await expect.element(page.getByTestId('track-list')).not.toBeInTheDocument();
        await page.getByRole('button', { name: 'Done' }).click();
        await expect.element(page.getByTestId('point-panel')).not.toBeInTheDocument();
        await expect.element(page.getByRole('checkbox', { name: 'Show Spring' })).toBeChecked();
    });
});

describe('Name field at the point', () => {
    async function adding() {
        const { map } = await render(pointLink);
        await trackMenu('Spring', 'Add point');
        await click(map, ELSEWHERE);
        await expect.element(nameField()).toHaveValue('001');
        return map;
    }

    test('Preset', async () => {
        const map = await adding();
        await page.getByRole('button', { name: 'Water' }).click();
        await expect.poll(() => names(map)).toEqual(['Spring', 'Water']);
        await expect.element(nameField()).not.toBeInTheDocument();
    });

    test('Next point without a confirmation', async () => {
        const map = await adding();
        await nameField().fill('Camp');
        await click(map, FAR);
        await expect.element(nameField()).toHaveValue('001');
        await expect.poll(() => names(map)).toEqual(['Spring', 'Camp', '001']);
    });

    test('Screen keyboard', async () => {
        await adding();
        const view = window.visualViewport;
        if (!view) {
            throw new Error('no visualViewport');
        }
        const field = () => page.getByTestId('point-name').element().getBoundingClientRect();
        // the keyboard of a phone makes only the visual viewport smaller; here it ends above the field
        const height = Math.round(field().bottom) - 40;
        Object.defineProperty(view, 'height', { value: height, configurable: true });
        try {
            view.dispatchEvent(new Event('resize'));
            expect(field().bottom).toBeLessThanOrEqual(height);
            expect(field().top).toBeGreaterThanOrEqual(0);
        } finally {
            Reflect.deleteProperty(view, 'height');
        }
    });

    test('Escape in the field', async () => {
        const map = await adding();
        await nameField().fill('Camp');
        await userEvent.keyboard('{Escape}');
        await expect.element(nameField()).not.toBeInTheDocument();
        expect(names(map)).toEqual(['Spring', '001']);
        // the same Escape does not end the point mode
        await expect.element(page.getByTestId('point-panel')).toBeVisible();
    });

    test('Click outside during an edit', async () => {
        const { map } = await render(pointLink);
        await newTrack(map, [ELSEWHERE, FAR]);
        pressEscape();
        await click(map, SPOT);
        await chooseFromMenu('Rename');
        await nameField().fill('Pass');
        await click(map, P(41.689, 44.78));
        await expect.element(nameField()).not.toBeInTheDocument();
        await expect.poll(() => names(map)).toEqual(['Pass']);
        await expect.element(editPanel()).toBeVisible();
    });

    test('the field follows the point when the map moves', async () => {
        const map = await adding();
        const top = () => page.getByTestId('point-name').element().getBoundingClientRect().top;
        const before = top();
        map.panBy([0, 60], { animate: false });
        await expect.poll(() => Math.round(before - top())).toBe(60);
    });
});
