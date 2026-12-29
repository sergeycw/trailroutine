import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { heatmapButton, names, openSwitcher, pick, pressed } from '@/test/layer-switcher';
import { mapLayerIds, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { STORAGE_KEY } from './settings';

// The pins of the basemaps in All layers. The test titles are the scenarios of the spec map-layers.

setupApp();

describe('Pinned basemaps', () => {
    test('Pin a basemap', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        const pin = switcher.getByRole('button', { name: 'Pin OpenTopoMap' });
        await pin.click();
        // a fourth circle in the order of the list, the map does not change
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'OpenTopoMap', 'Google Map', 'Google Satellite']);
        await expect.element(pin).toHaveAttribute('aria-pressed', 'true');
        expect(mapLayerIds(map)).toEqual(['Of']);
        await pin.click();
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
    });

    test('Pin limits', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByRole('button', { name: 'Pin OpenTopoMap' }).click();
        await expect.poll(names).toHaveLength(4);
        const yandex = switcher.getByRole('button', { name: 'Pin Yandex map' });
        await expect.element(yandex).toHaveAttribute('aria-disabled', 'true');
        // Playwright does not click an aria-disabled element: a DOM click, as a finger tap
        (yandex.element() as HTMLElement).click();
        // the reason in a toast: a finger has no label
        await expect.element(page.getByText('4 pins at most').first()).toBeVisible();
        expect(names()).toHaveLength(4);
        for (const name of ['Pin OpenTopoMap', 'Pin Google Map', 'Pin Google Satellite']) {
            await switcher.getByRole('button', { name }).click();
        }
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor']);
        const last = switcher.getByRole('button', { name: 'Pin OpenFreeMap Outdoor' });
        await expect.element(last).toHaveAttribute('aria-disabled', 'true');
        (last.element() as HTMLElement).click();
        expect(names()).toEqual(['OpenFreeMap Outdoor']);
        // no pin for dated imagery
        expect(switcher.getByRole('button', { name: 'Pin Satellite by date' }).elements()).toHaveLength(0);
    });

    test('Pins after a reload', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByRole('button', { name: 'Pin Sentinel-2 cloudless' }).click();
        await expect.poll(names).toHaveLength(4);
        await cleanup();
        const { map } = await renderApp(tiles);
        await expect
            .poll(names)
            .toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite', 'Sentinel-2 cloudless']);
        await page.getByRole('button', { name: 'Sentinel-2 cloudless', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['S2']);
    });

    test('Heatmap kind', async () => {
        const { map } = await renderApp(tiles);
        await pick('Run');
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sr']);
        await page.getByRole('button', { name: 'Strava heatmap (run)', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
        await page.getByRole('button', { name: 'Strava heatmap (run)', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sr']);
        expect(heatmapButton()?.getAttribute('aria-label')).toBe('Strava heatmap (run)');
    });

    test('A fallback does not change the pins', async () => {
        // both basemaps before OpenStreetMap in the chain OpenFreeMap → Tracestrack → OpenStreetMap are unavailable
        const unavailable = new URL('/__status__/503/tile.png', location.href).href;
        tiles.respond(/^https:\/\/tiles\.openfreemap\.org\/planet$/, unavailable);
        tiles.respond(/tracestrack/, unavailable);
        const { map } = await renderApp(tiles);
        await expect.poll(() => mapLayerIds(map)).toEqual(['O']);
        // OpenStreetMap is not pinned: no circle is marked
        expect(names()).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        expect(pressed()).toEqual(['false', 'false', 'false']);
        await page.getByRole('button', { name: 'Google Map', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['G']);
    });

    test('Круг во время отката', async () => {
        tiles.respond(
            /^https:\/\/tiles\.openfreemap\.org\/planet$/,
            new URL('/__status__/503/tile.png', location.href).href,
        );
        const { map } = await renderApp(tiles);
        // OpenFreeMap is unavailable: Tracestrack is on the map, the circle of OpenFreeMap is not marked
        await expect.poll(() => mapLayerIds(map)).toEqual(['Tt']);
        expect(pressed()).toEqual(['false', 'false', 'false']);
        await page.getByRole('button', { name: 'OpenFreeMap Outdoor', exact: true }).click();
        // the click tries OpenFreeMap again; Tracestrack does not become the selection or a pin
        await expect.poll(() => location.hash).toContain('l=Of');
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
        expect(saved.selection.base).toBe('Of');
        expect(saved.pinned).toEqual(['Of', 'G', 'L']);
    });

    test('Отмеченный круг не меняет подложку', async () => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ version: 1, listed: {}, custom: [], selection: { base: 'Otm', overlays: [] } }),
        );
        const { map } = await renderApp(tiles);
        await expect.poll(() => mapLayerIds(map)).toEqual(['Otm']);
        expect(pressed()).toEqual(['true', 'false', 'false']);
        await page.getByRole('button', { name: 'OpenTopoMap', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Otm']);
        expect(location.hash).toMatch(/l=Otm(&|$)/);
    });
});
