import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { names, openSwitcher, pick, pressed, rowNames, storedListed } from '@/test/layer-switcher';
import { mapLayerIds, openAttribution, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';

// The layers of the map from All layers. The test titles are the scenarios of the spec map-layers.

setupApp();

describe('Подложка и оверлеи', () => {
    test('Сменить подложку', async () => {
        const { map } = await renderApp(tiles);
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['L']);
        tiles.requested.length = 0;
        map.jumpTo({ zoom: 9 });
        await expect.poll(() => map.loaded(), { timeout: 10_000 }).toBe(true);
        expect(tiles.requested.some((url) => url.includes('google.com/vt/lyrs=s'))).toBe(true);
        expect(tiles.requested.some((url) => url.includes('tile.openstreetmap.org'))).toBe(false);
        expect(location.hash).toContain('l=L');
    });

    test('Серый фон под слоями', async () => {
        // the satellite tiles never come (404): so under the new basemap the background shows, not the previous map
        tiles.respond(/google\.com\/vt\/lyrs=s/, new URL('/__status__/404/tile.png', location.href).href);
        const { map } = await renderApp(tiles);
        expect(map.getStyle().layers[0]).toMatchObject({
            id: 'background',
            type: 'background',
            paint: { 'background-color': '#ddd' },
        });
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        // the previous basemap goes away at once, without a wait for the load of the new one
        await expect.poll(() => mapLayerIds(map), { timeout: 1000 }).toEqual(['L']);
        expect(map.getStyle().layers[0].id).toBe('background');
    });

    test('Порядок оверлеев', async () => {
        storedListed({ Sa: true, Nm: true });
        const { map } = await renderApp(tiles);
        // the Strava heatmap is a column button: All layers has no heatmaps (design custom-bases-in-list)
        await page.getByRole('button', { name: 'Strava heatmap (all)', exact: true }).click();
        const switcher = await openSwitcher();
        await switcher.getByText('Norway topo').click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Nm', 'Sa']);
        expect(location.hash).toContain('l=Of/Nm/Sa');
    });

    test('Атрибуция слоя', async () => {
        await renderApp(tiles, '#l=O/Wh');
        await openAttribution();
        await expect.element(page.getByRole('link', { name: 'Waymarked Hiking Trails' })).toBeInTheDocument();
        await expect.element(page.getByRole('link', { name: '© OpenStreetMap contributors' })).toBeInTheDocument();
    });

    test('Слой с минимальным зумом', async () => {
        storedListed({ Gbt: true });
        const { map } = await renderApp(tiles, '#m=10/54.45900/-3.02400&l=O/Gbt');
        await expect.poll(() => map.loaded(), { timeout: 10_000 }).toBe(true);
        expect(tiles.requested.some((url) => url.includes('virtualearth'))).toBe(false);
        const switcher = await openSwitcher();
        await expect.element(switcher.getByText('zoom ≥ 12')).toBeVisible();
    });

    test('клик по поповеру не двигает карту', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        const before = map.getCenter();
        // The side padding below the rounded corner: a point in the corner is outside the panel.
        await userEvent.dblClick(switcher.element(), { position: { x: 5, y: 60 } });
        expect(map.getCenter()).toEqual(before);
    });
});

// spec map-layers, «Basemap sections of the circles»
describe('Basemap sections', () => {
    test('Sections of the circles', async () => {
        await renderApp(tiles, '#m=8/46/8&l=Of');
        const switcher = await openSwitcher();
        const sections = [...switcher.getByRole('group', { name: 'Basemaps' }).element().querySelectorAll('fieldset')];
        expect(sections.map((section) => section.querySelector('legend')?.textContent?.trim())).toEqual([
            'Topo maps',
            'Maps',
            'Satellite',
            'Other',
        ]);
        expect(rowNames(switcher, 'Maps')).toEqual(['Google Map', 'Yandex map', 'OpenStreetMap', 'Google Terrain']);
        expect(rowNames(switcher, 'Other')).toEqual(['Satellite by date']);
    });

    test('A choice in the list does not change the circles', async () => {
        await renderApp(tiles, '#m=8/46/8&l=Of');
        await pick('Yandex map');
        await expect.poll(() => location.hash).toContain('l=Y');
        // Yandex map is not pinned: no circle is marked, and the circles stay
        expect(names()).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        expect(pressed()).toEqual(['false', 'false', 'false']);
        // the section labels have no image of a circle any more
        const switcher = await openSwitcher();
        expect(switcher.element().querySelectorAll('legend img')).toHaveLength(0);
    });
});

describe('Glass over satellite imagery', () => {
    test('Satellite basemap', async () => {
        await renderApp(tiles);
        const glass = () => getComputedStyle(document.documentElement).getPropertyValue('--glass');
        const usual = glass();
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        // over a photo the panels are solid: the glass is the color of the cards
        await expect.poll(glass).toBe(getComputedStyle(document.documentElement).getPropertyValue('--card'));
        expect(glass()).not.toBe(usual);
        await page.getByRole('button', { name: 'Google Map', exact: true }).click();
        await expect.poll(glass).toBe(usual);
    });
});
