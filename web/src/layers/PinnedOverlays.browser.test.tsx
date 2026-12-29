import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { columnButtons, names, openSwitcher, rowNames } from '@/test/layer-switcher';
import { mapLayerIds, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { serializeCustomLayer } from './custom';
import { STORAGE_KEY } from './settings';

// The pins of the overlays in All layers. The test titles are the scenarios of the spec map-layers.

setupApp();

describe('Pinned overlays', () => {
    // the buttons under the circles: the heatmap, the mountain shade, the pinned overlays, the dated imagery
    const capsule = () =>
        columnButtons()
            .filter((button) => !button.querySelector('img'))
            .map((button) => button.getAttribute('aria-label'));

    test('Pin an overlay', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        const pin = switcher.getByRole('button', { name: 'Pin Contour lines' });
        await pin.click();
        await expect.element(pin).toHaveAttribute('aria-pressed', 'true');
        await expect
            .poll(capsule)
            .toEqual(['Strava heatmap (all)', 'Mountain shade', 'Contour lines', 'Satellite by date']);
        // a pin adds a button and does not turn the overlay on
        expect(mapLayerIds(map)).toEqual(['Of']);
        await userEvent.keyboard('{Escape}');
        const button = page.getByRole('button', { name: 'Contour lines', exact: true });
        await expect.element(button).toHaveAttribute('aria-pressed', 'false');
        await button.click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Ct']);
        await expect.element(button).toHaveAttribute('aria-pressed', 'true');
        await button.click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
    });

    test('Unpin an overlay on the map', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        const pin = switcher.getByRole('button', { name: 'Pin Contour lines' });
        await pin.click();
        await switcher.getByRole('checkbox', { name: /^Contour lines/ }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Ct']);
        await pin.click();
        await expect.poll(capsule).toEqual(['Strava heatmap (all)', 'Mountain shade', 'Satellite by date']);
        expect(mapLayerIds(map)).toEqual(['Of', 'Ct']);
    });

    test('Overlay pin limit', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        // the order of the list, not the order of the presses
        await switcher.getByLabelText('Find a layer').fill('waymarked');
        await switcher.getByRole('button', { name: 'Pin Waymarked Hiking Trails' }).click();
        await switcher.getByLabelText('Find a layer').fill('');
        await switcher.getByRole('button', { name: 'Pin Contour lines' }).click();
        const both = [
            'Strava heatmap (all)',
            'Mountain shade',
            'Contour lines',
            'Waymarked Hiking Trails',
            'Satellite by date',
        ];
        await expect.poll(capsule).toEqual(both);
        await switcher.getByLabelText('Find a layer').fill('waymarked');
        const third = switcher.getByRole('button', { name: 'Pin Waymarked Cycling Trails' });
        await expect.element(third).toHaveAttribute('aria-disabled', 'true');
        // Playwright does not click an aria-disabled element: a DOM click, as a finger tap
        (third.element() as HTMLElement).click();
        await expect.element(page.getByText('2 pins at most').first()).toBeVisible();
        expect(capsule()).toEqual(both);
        // the pins of the basemaps have their own limit
        await switcher.getByLabelText('Find a layer').fill('');
        await switcher.getByRole('button', { name: 'Pin OpenTopoMap' }).click();
        await expect.poll(names).toHaveLength(4);
        for (const name of ['Pin Contour lines', 'Pin Waymarked Hiking Trails']) {
            await switcher.getByRole('button', { name }).click();
        }
        await expect.poll(capsule).toEqual(['Strava heatmap (all)', 'Mountain shade', 'Satellite by date']);
    });

    test('Overlay pins after a reload', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByLabelText('Find a layer').fill('waymarked');
        await switcher.getByRole('button', { name: 'Pin Waymarked Hiking Trails' }).click();
        await expect.poll(capsule).toHaveLength(4);
        await cleanup();
        await renderApp(tiles);
        await expect
            .poll(capsule)
            .toEqual(['Strava heatmap (all)', 'Mountain shade', 'Waymarked Hiking Trails', 'Satellite by date']);
        // the pinned overlay is in the list, although its default is hidden, and Configure layers has no check box for it
        const reopened = await openSwitcher();
        await expect.poll(() => rowNames(reopened, 'Overlays')).toContain('Waymarked Hiking Trails');
        await reopened.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await expect.element(dialog.getByRole('checkbox', { name: 'Waymarked Cycling Trails' })).toBeVisible();
        expect(dialog.getByRole('checkbox', { name: 'Waymarked Hiking Trails' }).elements()).toHaveLength(0);
    });

    test('Overlays without a pin', async () => {
        const code = serializeCustomLayer({
            name: 'My ski tracks',
            url: 'https://tiles.example.test/{z}/{x}/{y}.png',
            tms: false,
            scaleDependent: false,
            maxZoom: 18,
            isOverlay: true,
            isTop: true,
        });
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ version: 1, groupDefaults: true, listed: {}, custom: [code], selection: null }),
        );
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await expect.element(switcher.getByText('My ski tracks')).toBeVisible();
        const pins = () =>
            switcher
                .getByRole('group', { name: 'Overlays', exact: true })
                .getByRole('button', { name: /^Pin / })
                .elements()
                .map((pin) => pin.getAttribute('aria-label'));
        expect(pins()).toEqual(['Pin Contour lines']);
        // a map of one country is found by the search and has no pin
        await switcher.getByLabelText('Find a layer').fill('norway topo');
        await expect.element(switcher.getByText('Norway topo')).toBeVisible();
        expect(switcher.getByRole('button', { name: /^Pin / }).elements()).toHaveLength(0);
    });
});
