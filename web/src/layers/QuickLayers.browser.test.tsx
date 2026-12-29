import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import {
    circles,
    columnButtons,
    heatmapButton,
    names,
    openSwitcher,
    pressed,
    storedListed,
} from '@/test/layer-switcher';
import { mapLayerIds, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { serializeCustomLayer } from './custom';

// The buttons of the quick layers column. The test titles are the scenarios of the spec map-layers.

setupApp();

describe('Name of a column button', () => {
    test('Name on hover', async () => {
        await renderApp(tiles);
        const button = page.getByRole('button', { name: 'Strava heatmap (all)', exact: true });
        await userEvent.hover(button);
        // the text is only in the label: the button has the name in aria-label
        const label = page.getByText('Strava heatmap (all)', { exact: true });
        await expect.element(label).toBeVisible();
        expect(label.element().getBoundingClientRect().right).toBeLessThan(
            button.element().getBoundingClientRect().left,
        );
        await userEvent.unhover(button);
        await expect.element(label).not.toBeInTheDocument();
    });
});

describe('Circles of the pinned basemaps', () => {
    test('Превью без настроек', async () => {
        await renderApp(tiles);
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        expect(pressed()).toEqual(['true', 'false', 'false']);
        // each of the three basemaps has an image from the build, not an empty circle
        expect(circles().map((button) => button.querySelector('img')?.getAttribute('src'))).toEqual([
            expect.stringMatching(/thumbnails\/Of\.webp/),
            expect.stringMatching(/thumbnails\/G\.webp/),
            expect.stringMatching(/thumbnails\/L\.webp/),
        ]);
    });

    test('Подложка по превью', async () => {
        const { map } = await renderApp(tiles);
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['L']);
        expect(location.hash).toMatch(/l=L(&|$)/);
        expect(pressed()).toEqual(['false', 'false', 'true']);
    });

    test('The pinned basemap on the map marks its circle', async () => {
        await renderApp(tiles, '#m=8/46/8&l=G');
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        expect(pressed()).toEqual(['false', 'true', 'false']);
    });

    test('Выбранная подложка вне превью', async () => {
        const code = serializeCustomLayer({
            name: 'My winter map',
            url: 'https://tiles.example.test/{z}/{x}/{y}.png',
            tms: false,
            scaleDependent: false,
            maxZoom: 18,
            isOverlay: false,
            isTop: false,
        });
        await renderApp(tiles, `#m=8/46/8&l=${code}`);
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        expect(pressed()).toEqual(['false', 'false', 'false']);
    });

    test('Превью без запросов тайлов', async () => {
        const { map } = await renderApp(tiles, '#m=8/46/8&l=O');
        await expect.poll(() => map.loaded(), { timeout: 10_000 }).toBe(true);
        expect(circles()).toHaveLength(3);
        expect(tiles.requested.some((url) => url.includes('tile.openstreetmap.org'))).toBe(true);
        // the preview images are from the build: there are no tiles of the three column basemaps
        expect(tiles.requested.filter((url) => /openfreemap|tracestrack|google\.com/u.test(url))).toEqual([]);
    });

    test('Скрытая подложка в превью', async () => {
        storedListed({ G: false });
        const { map } = await renderApp(tiles);
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        await page.getByRole('button', { name: 'Google Map', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['G']);
    });
});

describe('Контраст кнопок столбца', () => {
    test('Контраст кругов и значков', async () => {
        await renderApp(tiles);
        await expect.poll(names).toHaveLength(3);
        for (const circle of circles()) {
            // a dark 1.5 px ring and a shadow (design quick-circle-contrast)
            const shadow = getComputedStyle(circle).boxShadow;
            expect(shadow).toMatch(/rgba\(0, 0, 0, 0\.45\) 0px 0px 0px 1\.5px/u);
            expect(shadow).toMatch(/rgba\(0, 0, 0, 0\.35\) 0px 1px 4px/u);
        }
        const group = page.getByRole('group', { name: 'Quick layers' }).element();
        // the menus of the column are gone (design layers-one-list, design pinned-basemaps): only All layers opens a
        // list
        const popups = [...group.querySelectorAll('button[aria-haspopup]')];
        expect(popups.map((button) => button.getAttribute('aria-label'))).toEqual(['All layers']);
    });
});

describe('Переключатели оверлеев справа', () => {
    test('Оверлей кнопкой', async () => {
        const { map } = await renderApp(tiles);
        await page.getByRole('button', { name: 'Strava heatmap (all)', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sa']);
        expect(heatmapButton()?.getAttribute('aria-pressed')).toBe('true');
        await page.getByRole('button', { name: 'Strava heatmap (all)', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
        expect(heatmapButton()?.getAttribute('aria-pressed')).toBe('false');
    });

    test('Кнопка хитмэпа при снятом в настройках', async () => {
        storedListed({ Sa: false });
        await renderApp(tiles);
        await expect.poll(() => heatmapButton()?.getAttribute('aria-label')).toBe('Strava heatmap (all)');
    });

    test('Снимки по датам под кнопками с меню', async () => {
        await renderApp(tiles);
        await expect
            .poll(() => columnButtons().map((button) => button.getAttribute('aria-label')))
            .toEqual([
                'OpenFreeMap Outdoor',
                'Google Map',
                'Google Satellite',
                'Strava heatmap (all)',
                'Mountain shade',
                'Satellite by date',
            ]);
    });

    test('Mountain shade button', async () => {
        const { map } = await renderApp(tiles);
        const button = page.getByRole('button', { name: 'Mountain shade', exact: true });
        await expect.element(button).toHaveAttribute('aria-pressed', 'false');
        await button.click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sh']);
        await expect.element(button).toHaveAttribute('aria-pressed', 'true');
        await button.click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
    });

    test('The button of Mountain shade always stays', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await expect.element(switcher.getByRole('checkbox', { name: /^Mountain shade/ })).toBeVisible();
        expect(switcher.getByRole('button', { name: 'Pin Mountain shade' }).elements()).toHaveLength(0);
        await switcher.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await expect.element(dialog.getByRole('checkbox').first()).toBeVisible();
        expect(dialog.getByText('Mountain shade').elements()).toHaveLength(0);
    });
});
