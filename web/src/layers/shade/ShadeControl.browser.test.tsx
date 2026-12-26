import type { Map as MapLibreMap } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { mapLayerIds, openAttribution, renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { shadeMoment } from './protocol';

// The control of the shade on a real map. The relief is a fixture without mountains: the shade is only day or night
// (the shade of a mountain is in shader.test.ts). The test titles are the scenarios of the spec map-layers.

const KAZBEGI = '#m=13/42.66/44.64';
// 13:00 in Georgia (UTC+4)
const NOON = new Date('2026-10-09T09:00:00Z');

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(() => {
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

const control = page.getByTestId('shade-control');
const slider = page.getByRole('slider', { name: 'Time of the shade' });
const time = () => page.getByTestId('shade-time').element().textContent;
const date = () => page.getByTestId('shade-date').element().textContent;
const reliefRequests = () => tiles.requested.filter((url) => url.includes('elevation-tiles-prod/terrarium'));

// The brightness of the map center. The canvas keeps its picture only until the end of the frame.
async function brightness(map: MapLibreMap): Promise<number> {
    const pixel = new Uint8Array(4);
    await new Promise<void>((resolve) => {
        map.once('render', () => {
            const canvas = map.getCanvas();
            const gl = canvas.getContext('webgl2') as WebGL2RenderingContext;
            gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            resolve();
        });
        map.triggerRepaint();
    });
    return pixel[0] + pixel[1] + pixel[2];
}

describe('Control of the shade', () => {
    test('Shade control shows', async () => {
        const { map } = await renderApp(tiles, `${KAZBEGI}&l=O`, { now: NOON });
        await expect.poll(() => mapLayerIds(map)).toEqual(['O']);
        expect(control.elements()).toHaveLength(0);
        expect(reliefRequests()).toEqual([]);

        await page.getByTestId('layers-button').click();
        await page.getByRole('checkbox', { name: /^Mountain shade/ }).click();
        await expect.element(control).toBeVisible();
        expect(date()).toContain('Oct 9');
        expect(time()).toBe('13:00');
        await expect.poll(() => mapLayerIds(map)).toEqual(['O', 'Sh']);
        expect(map.getLayer('Sh')?.type).toBe('raster');
        await expect.poll(() => reliefRequests().length).toBeGreaterThan(0);
        await openAttribution();
        await expect.element(page.getByRole('link', { name: 'Terrain: Mapzen, sources' })).toBeInTheDocument();
    });

    test('Other time', async () => {
        const { map } = await renderApp(tiles, `${KAZBEGI}&l=O/Sh`, { now: NOON });
        await expect.element(slider).toBeVisible();
        await expect.poll(() => map.areTilesLoaded()).toBe(true);
        const day = await brightness(map);

        await slider.fill('1170');
        expect(time()).toBe('19:30');
        await expect.poll(shadeMoment).toBe(Date.parse('2026-10-09T15:30:00Z'));
        await expect.poll(() => brightness(map)).toBeLessThan(day);
    });

    test('Other date', async () => {
        await renderApp(tiles, `${KAZBEGI}&l=O/Sh`, { now: NOON });
        await page.getByTestId('shade-date').click();
        const input = page.getByLabelText('Date of the shade', { exact: true }).last();
        await input.fill('2026-12-21');
        await userEvent.keyboard('{Enter}');
        await expect.poll(date).toContain('Dec 21');
        expect(time()).toBe('13:00');
        await expect.poll(shadeMoment).toBe(Date.parse('2026-12-21T09:00:00Z'));
    });

    test.for([
        ['polar day', '2026-06-21T10:00:00Z', '12:00'],
        ['polar night', '2026-12-21T11:00:00Z', '12:00'],
    ])('Polar day and polar night: %s', async ([, now, clock]) => {
        // Longyearbyen, Svalbard
        await renderApp(tiles, '#m=13/78.22/15.65&l=O/Sh', { now: new Date(now) });
        await expect.element(slider).toHaveAttribute('min', '0');
        await expect.element(slider).toHaveAttribute('max', '1435');
        expect(time()).toBe(clock);
    });

    test('Shade at a far zoom', async () => {
        await renderApp(tiles, '#m=7/42.66/44.64&l=O/Sh', { now: NOON });
        await expect.element(page.getByText('Zoom in to see the shade')).toBeVisible();
        expect(slider.elements()).toHaveLength(0);
        expect(reliefRequests()).toEqual([]);
    });
});

describe('Local time of the shade', () => {
    test('Turned on at night', async () => {
        // 23:00 in Georgia, the sunset is at about 18:30
        await renderApp(tiles, `${KAZBEGI}&l=O/Sh`, { now: new Date('2026-10-09T19:00:00Z') });
        await expect.element(control).toBeVisible();
        expect(date()).toContain('Oct 9');
        expect(time()).toBe('17:30');
    });

    test('Place in another time zone', async () => {
        const { map } = await renderApp(tiles, `${KAZBEGI}&l=O/Sh`, { now: NOON });
        await expect.element(slider).toBeVisible();
        // Zermatt: UTC+2 in October
        map.jumpTo({ center: [7.75, 46.02] });
        await expect.poll(shadeMoment).toBe(Date.parse('2026-10-09T11:00:00Z'));
        expect(time()).toBe('13:00');
        expect(date()).toContain('Oct 9');
    });
});
