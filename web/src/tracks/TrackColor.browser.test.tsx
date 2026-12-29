import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { lines, track } from '@/test/track-list';
import { TRACK_COLORS } from './model';

// The color of a track: palette, picker, recent colors. Test names are scenarios of the spec tracks.

setupApp();

describe('Любой цвет трека', () => {
    // one line for each track, in the list order
    const color = (map: MaplibreMap, index: number) => lines(map)[index]?.properties?.color;
    const hex = () => page.getByRole('textbox', { name: 'Hex color' });

    // synthetic pointer on the hue bar: a fraction of the width from left to right
    function pointer(type: string, element: Element, x: number, pointerType = 'mouse') {
        const rect = element.getBoundingClientRect();
        element.dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                pointerId: 1,
                pointerType,
                isPrimary: true,
                button: 0,
                buttons: type === 'pointerup' ? 0 : 1,
                clientX: rect.left + rect.width * x,
                clientY: rect.top + rect.height / 2,
            }),
        );
    }

    test('Свой цвет из поля hex', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => color(map, 0)).toBe(TRACK_COLORS[0]);
        await page.getByRole('button', { name: 'Color of A' }).click();
        await hex().fill('#14B8A6');
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => color(map, 0)).toBe('#14b8a6');
        await expect.element(hex()).toHaveValue('#14b8a6');
        await expect.element(page.getByRole('slider', { name: 'Hue' })).toBeVisible();
    });

    test.each(['mouse', 'touch'])('Свой цвет перетаскиванием: %s', async (pointerType) => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => color(map, 0)).toBe(TRACK_COLORS[0]);
        await page.getByRole('button', { name: 'Color of A' }).click();
        const hue = page.getByRole('slider', { name: 'Hue' }).element();
        pointer('pointerdown', hue, 0.5, pointerType);
        pointer('pointermove', hue, 0.1, pointerType);
        await expect.element(page.getByRole('slider', { name: 'Hue' })).toHaveAttribute('aria-valuenow', '36');
        // while the pointer is not released, the track keeps the old color: the map would repaint in a frame or two
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(color(map, 0)).toBe(TRACK_COLORS[0]);
        pointer('pointerup', hue, 0.1, pointerType);
        const picked = (hex().element() as HTMLInputElement).value;
        expect(picked).not.toBe(TRACK_COLORS[0]);
        await expect.poll(() => color(map, 0)).toBe(picked);
    });

    test('Свой цвет с клавиатуры', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => color(map, 0)).toBe(TRACK_COLORS[0]);
        await page.getByRole('button', { name: 'Color of A' }).click();
        const hue = page.getByRole('slider', { name: 'Hue' });
        const before = Number(hue.element().getAttribute('aria-valuenow'));
        (hue.element() as HTMLElement).focus();
        await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
        await expect.element(hue).toHaveAttribute('aria-valuenow', String(before + 10));
        const picked = (hex().element() as HTMLInputElement).value;
        expect(picked).not.toBe(TRACK_COLORS[0]);
        await expect.poll(() => color(map, 0)).toBe(picked);
    });

    test('Набранный hex при закрытии', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => color(map, 0)).toBe(TRACK_COLORS[0]);
        await page.getByRole('button', { name: 'Color of A' }).click();
        await hex().fill('#14b8a6');
        await userEvent.keyboard('{Escape}');
        await expect.element(hex()).not.toBeInTheDocument();
        await expect.poll(() => color(map, 0)).toBe('#14b8a6');
    });

    test('Неверный hex', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => color(map, 0)).toBe(TRACK_COLORS[0]);
        await page.getByRole('button', { name: 'Color of A' }).click();
        await hex().fill('#12zz');
        (hex().element() as HTMLInputElement).blur();
        await expect.element(hex()).toHaveValue(TRACK_COLORS[0]);
        expect(color(map, 0)).toBe(TRACK_COLORS[0]);
    });

    test('Недавние цвета', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}/${track('B')}`);
        await expect.poll(() => lines(map)).toHaveLength(2);
        await page.getByRole('button', { name: 'Color of A' }).click();
        await hex().fill('#14b8a6');
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => color(map, 0)).toBe('#14b8a6');
        await userEvent.keyboard('{Escape}');
        await expect.element(hex()).not.toBeInTheDocument();
        await page.getByRole('button', { name: 'Color of B' }).click();
        await expect.element(page.getByRole('button', { name: 'Recent color #14b8a6' })).toBeVisible();
        // one row of six: the custom color first, then the first five preset colors
        const swatches = page.getByRole('dialog').getByRole('button', { name: /^(Recent color|Color \d)/ });
        expect(swatches.elements().map((button) => button.ariaLabel)).toEqual([
            'Recent color #14b8a6',
            'Color 1',
            'Color 2',
            'Color 3',
            'Color 4',
            'Color 5',
        ]);
        await page.getByRole('button', { name: 'Recent color #14b8a6' }).click();
        await expect.poll(() => color(map, 1)).toBe('#14b8a6');
    });

    test('Выбранный готовый цвет в строке', async () => {
        // an old record of six recent colors: the three newest are read
        localStorage.setItem(
            'nakarte-web:recent-colors',
            JSON.stringify(['#111111', '#222222', '#333333', '#444444', '#555555', '#666666']),
        );
        await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A', { color: 5 })}`);
        await page.getByRole('button', { name: 'Color of A' }).click();
        const swatches = page.getByRole('dialog').getByRole('button', { name: /^(Recent color|Color \d)/ });
        expect(swatches.elements().map((button) => button.ariaLabel)).toEqual([
            'Recent color #111111',
            'Recent color #222222',
            'Recent color #333333',
            'Color 1',
            'Color 2',
            'Color 6',
        ]);
    });

    test('Фокус при открытии', async () => {
        await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A', { color: 1 })}`);
        await page.getByRole('button', { name: 'Color of A' }).click();
        await expect.element(page.getByRole('dialog')).toBeVisible();
        await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('dialog');
        await userEvent.keyboard('{Escape}');
        await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
        (page.getByRole('button', { name: 'Color of A' }).element() as HTMLElement).focus();
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => document.activeElement?.ariaLabel).toBe('Color 2');
    });
});
