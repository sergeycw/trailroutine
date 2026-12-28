import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { mapLayerIds, openAttribution, renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { serializeCustomLayer } from './custom';
import { STORAGE_KEY } from './settings';

// The layer switcher on a real map; the tiles are a fixture. The test titles are the scenarios of the spec map-layers.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(() => {
    vi.unstubAllGlobals();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

async function openSwitcher() {
    await page.getByTestId('layers-button').click();
    const switcher = page.getByTestId('layer-switcher');
    await expect.element(switcher).toBeVisible();
    return switcher;
}

function storedListed(listed: Record<string, boolean>) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 1, groupDefaults: true, listed, custom: [], selection: null }),
    );
}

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

// The buttons of the column: the
// first three are the circles, then the heatmap button, the mountain shade button and the dated
// imagery button (design custom-bases-in-list, design shade-always-pinned)
function columnButtons() {
    const group = page.getByRole('group', { name: 'Quick layers' }).element();
    return [...group.querySelectorAll('button[aria-pressed]')];
}
// the circles are the column buttons with an image: 1 to 4 pinned basemaps
const circles = () => columnButtons().filter((button) => button.querySelector('img'));
const names = () => circles().map((button) => button.getAttribute('aria-label'));
const pressed = () => circles().map((button) => button.getAttribute('aria-pressed'));
const heatmapButton = () => columnButtons().find((button) => !button.querySelector('img'));

// the rows of one part of the list, with the zoom hint
function rowNames(switcher: ReturnType<typeof page.getByTestId>, part: string) {
    const group = switcher.getByRole('group', { name: part, exact: true }).element();
    return [...group.querySelectorAll('label[data-layer]')].map((row) => row.textContent?.trim());
}

// a choice in All layers; the list stays open after it
async function pick(title: string) {
    const switcher = await openSwitcher();
    await switcher.getByText(title, { exact: true }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(switcher).not.toBeInTheDocument();
}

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
