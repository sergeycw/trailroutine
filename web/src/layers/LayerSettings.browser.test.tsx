import { afterEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { openSwitcher, rowNames } from '@/test/layer-switcher';
import { mapLayerIds, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';

// Configure layers and custom layers. The test titles are the scenarios of the spec map-layers.

setupApp();
afterEach(() => {
    vi.unstubAllGlobals();
});

describe('Настройка списка слоёв: слой на карте', () => {
    test('Hidden layer on the map', async () => {
        const first = await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByText('OpenTopoMap').click();
        await expect.poll(() => mapLayerIds(first.map)).toEqual(['Otm']);
        // uncheck the layer that is on the map now: it stays on the map and in the list while it is selected
        await switcher.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByText('OpenTopoMap').click();
        await dialog.getByRole('button', { name: 'Save' }).click();
        await expect.element(dialog).not.toBeInTheDocument();
        // the reload uses the own address of the previous visit: the app wrote l=Otm into it
        const hash = location.hash;
        expect(hash).toMatch(/l=Otm(&|$)/);
        await cleanup();
        const { map } = await renderApp(tiles, hash);
        await expect.poll(() => mapLayerIds(map)).toEqual(['Otm']);
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['L']);
        // the own address of the previous visit does not bring back the removed check mark
        expect(rowNames(await openSwitcher(), 'Basemaps')).not.toContain('OpenTopoMap');
    });
});

describe('Настройка списка слоёв', () => {
    test('Скрыть слой из списка', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        expect(rowNames(switcher, 'Basemaps')).toContain('CyclOSM');
        await switcher.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByText('CyclOSM').click();
        await dialog.getByRole('button', { name: 'Save' }).click();
        await expect.element(dialog).not.toBeInTheDocument();
        expect(rowNames(await openSwitcher(), 'Basemaps')).not.toContain('CyclOSM');

        // after the reload, it is hidden too
        await cleanup();
        await renderApp(tiles);
        expect(rowNames(await openSwitcher(), 'Basemaps')).not.toContain('CyclOSM');
    });
});

describe('Search in Configure layers', () => {
    test('Find a layer in the settings', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('searchbox', { name: 'Find a layer' }).fill('topo swe');
        expect(dialog.getByRole('checkbox').elements()).toHaveLength(1);
        await dialog.getByText('Sweden topo').click();
        await dialog.getByRole('button', { name: 'Save' }).click();
        await expect.element(dialog).not.toBeInTheDocument();
        // the layers that the query hid keep their check boxes
        const list = await openSwitcher();
        expect(rowNames(list, 'Overlays')).toContain('Sweden topo');
        expect(rowNames(list, 'Basemaps')).toContain('CyclOSM');
    });
});

describe('Настройка списка слоёв: кнопки столбца', () => {
    test('Кнопок столбца в настройке нет', async () => {
        await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByText('Configure layers').click();
        const dialog = page.getByRole('dialog');
        await expect.element(dialog.getByRole('checkbox', { name: 'OpenTopoMap' })).toBeChecked();
        await expect.element(dialog.getByRole('checkbox', { name: 'Tracestrack Topo' })).toBeChecked();
        // the pinned basemaps, the heatmap button and dated imagery are always in the list
        for (const name of [
            'OpenFreeMap Outdoor',
            'Google Map',
            'Google Satellite',
            'Strava heatmap (all)',
            'Satellite by date',
        ]) {
            expect(dialog.getByRole('checkbox', { name, exact: true }).elements(), name).toHaveLength(0);
        }
        await expect.element(dialog.getByRole('checkbox', { name: 'Strava heatmap (run)' })).toBeChecked();
    });
});

describe('Свои слои по URL', () => {
    // The CORS check uses the real fetch; the server of the custom layer is invented, so the test replaces its answer,
    // and all other requests go to the real fetch (MapLibre tiles go to the fixture through transformRequest)
    function stubTileServer(cors: boolean) {
        const realFetch = window.fetch.bind(window);
        vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input instanceof Request ? input.url : input);
            if (!url.includes('tiles.example.test')) {
                return realFetch(input, init);
            }
            if (!cors && init?.mode === 'cors') {
                throw new TypeError('Failed to fetch');
            }
            return new Response(null, { status: 200 });
        });
    }

    async function fillCustomLayer(url: string) {
        const switcher = await openSwitcher();
        await switcher.getByText('Add custom layer').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabelText('Tile url template').fill(url);
        await dialog.getByText('Overlay', { exact: true }).click();
        return dialog;
    }

    test('Добавить свой слой', async () => {
        stubTileServer(true);
        const { map } = await renderApp(tiles);
        const dialog = await fillCustomLayer('https://tiles.example.test/{z}/{x}/{y}.png');
        await dialog.getByRole('button', { name: 'Add layer' }).click();
        await expect.element(dialog).not.toBeInTheDocument();
        await expect.poll(() => mapLayerIds(map).length).toBe(2);
        await expect
            .poll(() => tiles.requested.some((url) => url.startsWith('https://tiles.example.test/')))
            .toBe(true);
        expect(location.hash).toMatch(/l=Of\/-cs[A-Za-z0-9_=-]+/);
        const switcher = await openSwitcher();
        await expect.element(switcher.getByRole('checkbox', { name: /Custom layer/ })).toBeChecked();
    });

    test('Сервер без CORS', async () => {
        stubTileServer(false);
        await renderApp(tiles);
        const dialog = await fillCustomLayer('https://tiles.example.test/{z}/{x}/{y}.png');
        await dialog.getByRole('button', { name: 'Add layer' }).click();
        await expect
            .element(dialog.getByRole('alert'))
            .toHaveTextContent(
                'The tile server does not allow loading its tiles on other sites (no CORS). Use proxy to load them.',
            );
        await expect.element(dialog.getByText('Use proxy')).toBeVisible();
    });

    test('Неподдерживаемый шаблон', async () => {
        await renderApp(tiles);
        const dialog = await fillCustomLayer('https://tiles.example.test/z{z_1}/{x_1024}/x{x}/{y_1024}/y{y}.png');
        await dialog.getByRole('button', { name: 'Add layer' }).click();
        await expect
            .element(dialog.getByRole('alert'))
            .toHaveTextContent('Variables {z_1}, {x_1024}, {y_1024} are not supported');
    });
});
