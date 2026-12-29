import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { heatmapButton, openSwitcher, pressed, rowNames } from '@/test/layer-switcher';
import { mapLayerIds, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { serializeCustomLayer } from './custom';

// The list All layers: its rows, the search. The test titles are the scenarios of the specs map-layers and web-client.

setupApp();

describe('All layers in one list', () => {
    test('Полный список', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await expect.element(switcher.getByRole('button', { name: 'Configure layers' })).toBeVisible();
        // the basemaps go as the circles, the overlays in the stacking order of the catalog
        expect(rowNames(switcher, 'Basemaps')).toEqual([
            'OpenFreeMap Outdoor',
            'Tracestrack Topo',
            'OpenTopoMap',
            'OSM Outdoors',
            'OpenCycleMap',
            'CyclOSM',
            'Google Map',
            'Yandex map',
            'OpenStreetMap',
            'Google Terrain',
            'Google Satellite',
            'ESRI Satellite',
            'Bing Satellite',
            'Yandex Satellite',
            'Sentinel-2 cloudless',
            'Satellite by date',
        ]);
        // the heatmap is the first overlay (owner 2026-12-19): the check box and the kinds
        await expect.element(switcher.getByRole('checkbox', { name: 'Strava heatmap', exact: true })).toBeVisible();
        expect(rowNames(switcher, 'Overlays')).toEqual([
            'All',
            'Run',
            'Ride',
            'Winter',
            'Mountains by Aleksey Tsvetkov zoom ≥ 2',
            'Mountain shade zoom ≥ 8',
            'Contour lines zoom ≥ 11',
        ]);
        await expect.element(switcher.getByRole('radio', { name: 'OpenFreeMap Outdoor' })).toBeChecked();
        await expect.element(switcher.getByRole('button', { name: 'Add custom layer' })).toBeVisible();
    });

    test('Basemap from the list', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByText('Sentinel-2 cloudless').click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['S2']);
        expect(location.hash).toMatch(/l=S2(&|$)/);
        await expect.element(switcher).toBeVisible();
        expect(pressed()).toEqual(['false', 'false', 'false']);
        await switcher.getByText('Google Satellite').click();
        await expect.poll(pressed).toEqual(['false', 'false', 'true']);
    });

    test('Heatmap from the list', async () => {
        const { map } = await renderApp(tiles, '#m=8/46/8&l=Of/Sa');
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sa']);
        const switcher = await openSwitcher();
        const heatmap = switcher.getByRole('checkbox', { name: 'Strava heatmap', exact: true });
        await expect.element(heatmap).toBeChecked();
        await switcher.getByRole('radio', { name: 'Ride' }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sb']);
        expect(location.hash).toMatch(/l=Of\/Sb(&|$)/);
        expect(heatmapButton()?.getAttribute('aria-pressed')).toBe('true');
        // the check box turns it off; the radio keeps the kind
        await heatmap.click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
        await expect.element(switcher.getByRole('radio', { name: 'Ride' })).toBeChecked();
        // a choice of a kind while the heatmap is off turns it on
        await switcher.getByRole('radio', { name: 'Run' }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sr']);
        await expect.element(heatmap).toBeChecked();
    });

    test('List without tile requests', async () => {
        await renderApp(tiles, '#m=8/46/8&l=O');
        const switcher = await openSwitcher();
        // the 15 basemaps of the groups have an image from the build
        await expect.poll(() => switcher.element().querySelectorAll('img').length).toBe(15);
        expect(tiles.requested.filter((url) => !url.includes('tile.openstreetmap.org'))).toEqual([]);
    });

    test('Своя подложка в списке', async () => {
        const code = serializeCustomLayer({
            name: 'My winter map',
            url: 'https://tiles.example.test/{z}/{x}/{y}.png',
            tms: false,
            scaleDependent: false,
            maxZoom: 18,
            isOverlay: false,
            isTop: false,
        });
        const { map } = await renderApp(tiles, `#m=8/46/8&l=${code}`);
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['L']);
        const switcher = await openSwitcher();
        const radio = switcher.getByRole('radio', { name: 'My winter map' });
        await expect.element(radio).not.toBeChecked();
        await switcher.getByText('My winter map').click();
        await expect.poll(() => mapLayerIds(map)).toEqual([code]);
    });
});

describe('Search in the layer list', () => {
    test('Find a hidden layer', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        expect(switcher.getByText('Norway topo').elements()).toHaveLength(0);
        await switcher.getByLabelText('Find a layer').fill('norway');
        await expect.element(switcher.getByText('Norway topo')).toBeVisible();
        expect(rowNames(switcher, 'Overlays')).toEqual(['Norway roads', 'Norway paper map', 'Norway topo']);
        expect(switcher.getByRole('radio').elements()).toHaveLength(0);
        await switcher.getByText('Norway topo').click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Nm']);
        // the list opens again without the query and has the layer, because it is on the map
        await userEvent.keyboard('{Escape}');
        await expect.element(switcher).not.toBeInTheDocument();
        const again = await openSwitcher();
        await expect.element(again.getByLabelText('Find a layer')).toHaveValue('');
        await expect.element(again.getByRole('checkbox', { name: 'Norway topo' })).toBeChecked();
        expect(again.getByText('Norway roads').elements()).toHaveLength(0);
    });

    test('Nothing found', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByLabelText('Find a layer').fill('zzz');
        await expect.element(switcher.getByText('No layers found')).toBeVisible();
        await expect.element(switcher.getByRole('button', { name: 'Configure layers' })).toBeVisible();
        await expect.element(switcher.getByRole('button', { name: 'Add custom layer' })).toBeVisible();
    });
});

describe('Единый вид меню', () => {
    test('Строки списка и пункты меню одной высоты', async () => {
        await renderApp(tiles);
        // offsetHeight is in CSS pixels: the window of the browser test is scaled, and getBoundingClientRect gives less
        const size = (element: Element) => [(element as HTMLElement).offsetHeight, getComputedStyle(element).fontSize];
        const switcher = await openSwitcher();
        const row = size(switcher.element().querySelector('label[data-layer]') as Element);
        await switcher.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await expect.element(dialog).toBeVisible();
        const dialogRow = size(dialog.element().querySelector('label') as Element);
        await dialog.getByRole('button', { name: 'Cancel' }).click();
        await expect.element(dialog).not.toBeInTheDocument();
        await page.getByRole('button', { name: 'Tracks menu', exact: true }).click();
        const menuItem = page.getByRole('menuitem').first();
        await expect.element(menuItem).toBeVisible();
        const item = size(menuItem.element());
        // 14 px, a 24 px row: the uniformity rule for menus and lists (AGENTS.md, design uniform-layer-menus)
        expect({ row, dialogRow, item }).toEqual({
            row: [24, '14px'],
            dialogRow: [24, '14px'],
            item: [24, '14px'],
        });
    });
});
