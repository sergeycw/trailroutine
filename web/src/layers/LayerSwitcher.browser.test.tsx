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

    test('Включить отмывку', async () => {
        const { map } = await renderApp(tiles);
        const switcher = await openSwitcher();
        await switcher.getByText('Relief shading').click();
        await expect.poll(() => map.getLayer('Hs')?.type).toBe('hillshade');
        await expect
            .poll(() => tiles.requested.some((url) => url.includes('elevation-tiles-prod/terrarium')))
            .toBe(true);
        await openAttribution();
        await expect.element(page.getByRole('link', { name: 'Terrain: Mapzen, sources' })).toBeInTheDocument();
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
        await userEvent.dblClick(switcher.element(), { position: { x: 5, y: 5 } });
        expect(map.getCenter()).toEqual(before);
    });
});

// spec map-layers, «Basemap sections of the circles»
describe('Basemap sections of the circles', () => {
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

    test('A section choice is the map of its circle', async () => {
        await renderApp(tiles, '#m=8/46/8&l=Of');
        await pick('Yandex map');
        await page.getByRole('button', { name: 'OpenFreeMap Outdoor' }).click();
        await page.getByRole('button', { name: 'Yandex map' }).click();
        await expect.poll(() => location.hash).toContain('l=Y');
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
        expect(rowNames(switcher, 'Overlays')).toEqual([
            'Mountains by Aleksey Tsvetkov zoom ≥ 2',
            'Relief shading',
            'Contour lines zoom ≥ 11',
            'Strava heatmap (all)',
            'Strava heatmap (run)',
            'Strava heatmap (ride)',
            'Strava heatmap (winter)',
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
        expect(pressed()).toEqual(['false', 'false', 'true']);
    });

    test('Heatmap from the list', async () => {
        const { map } = await renderApp(tiles, '#m=8/46/8&l=Of/Sa');
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sa']);
        const switcher = await openSwitcher();
        await switcher.getByText('Strava heatmap (ride)').click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sb']);
        expect(location.hash).toMatch(/l=Of\/Sb(&|$)/);
        expect(heatmapButton()?.getAttribute('aria-pressed')).toBe('true');
        // the second click turns it off
        await switcher.getByText('Strava heatmap (ride)').click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
    });

    test('List without tile requests', async () => {
        await renderApp(tiles, '#m=8/46/8&l=O');
        const switcher = await openSwitcher();
        // the 15 basemaps of the groups and the 3 section labels have an image from the build
        await expect.poll(() => switcher.element().querySelectorAll('img').length).toBe(18);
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

// the group of a circle: a popover outside the column (portal)
const group = () => document.querySelector<HTMLElement>('[data-slot=popover-content]');
const groupItem = (code: string) => {
    const item = group()?.querySelector<HTMLElement>(`button[data-layer="${code}"]`);
    if (!item) {
        throw new Error(`no ${code} in the group`);
    }
    return item;
};
const circleImage = (index: number) => circles()[index].querySelector('img')?.getAttribute('src');

// spec map-layers, «Group of a basemap circle»
describe('Group of a basemap circle', () => {
    test('Group on hover', async () => {
        await renderApp(tiles);
        // the element, not the locator: the group has its own «Google Satellite»
        const circle = page.getByRole('button', { name: 'Google Satellite', exact: true }).element();
        await userEvent.hover(circle);
        await expect.poll(group).not.toBeNull();
        const codes = [...(group()?.querySelectorAll('button[data-layer]') ?? [])].map((item) =>
            item.getAttribute('data-layer'),
        );
        expect(codes).toEqual(['L', 'E', 'I', 'S', 'S2']);
        expect(groupItem('L').getAttribute('aria-current')).toBe('true');
        expect(group()?.getBoundingClientRect().right).toBeLessThan(circle.getBoundingClientRect().left);
        await userEvent.unhover(circle);
        await expect.poll(group).toBeNull();
    });

    test('Choice in the group', async () => {
        await renderApp(tiles);
        await userEvent.hover(page.getByRole('button', { name: 'Google Map', exact: true }));
        await expect.poll(group).not.toBeNull();
        const yandex = groupItem('Y').querySelector('img')?.getAttribute('src');
        groupItem('Y').click();
        await expect.poll(() => location.hash).toContain('l=Y');
        await expect.poll(group).toBeNull();
        // the circle shows and selects the basemap of the choice
        expect(names()[1]).toBe('Yandex map');
        expect(circleImage(1)).toBe(yandex);
    });

    test('Long press opens the group', async () => {
        await renderApp(tiles, '#m=8/46/8&l=Of');
        const circle = circles()[2] as HTMLElement;
        circle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }));
        await expect.poll(group, { timeout: 2000 }).not.toBeNull();
        circle.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', isPrimary: true }));
        // the click after the long press selects nothing
        circle.click();
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(location.hash).toContain('l=Of');
    });
});

// spec map-layers, «Превью подложек справа»
describe('Image of a circle', () => {
    test('Image of the circle after a choice in the list', async () => {
        await renderApp(tiles, '#m=8/46/8&l=Of');
        const google = circleImage(1);
        await pick('Yandex map');
        await page.getByRole('button', { name: 'OpenFreeMap Outdoor', exact: true }).click();
        await expect.poll(() => location.hash).toContain('l=Of');
        const switcher = (await openSwitcher()).element();
        const yandex = switcher.querySelector('label[data-layer="Y"] img')?.getAttribute('src');
        expect(yandex).not.toBe(google);
        expect(circleImage(1)).toBe(yandex);
        // the label of the section has the image of its circle
        const maps = [...switcher.querySelectorAll('fieldset')].find(
            (section) => section.querySelector('legend')?.textContent?.trim() === 'Maps',
        );
        expect(maps?.querySelector('legend img')?.getAttribute('src')).toBe(yandex);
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
// first three are the circles, then the heatmap button and the dated imagery button (design custom-bases-in-list)
function columnButtons() {
    const group = page.getByRole('group', { name: 'Quick layers' }).element();
    return [...group.querySelectorAll('button[aria-pressed]')];
}
const circles = () => columnButtons().slice(0, 3);
const names = () => circles().map((button) => button.getAttribute('aria-label'));
const pressed = () => circles().map((button) => button.getAttribute('aria-pressed'));
const heatmapButton = () => columnButtons()[3];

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

describe('Превью подложек справа', () => {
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

    test('Подложка группы отмечает круг', async () => {
        await renderApp(tiles, '#m=8/46/8&l=P');
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Terrain', 'Google Satellite']);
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
        // the menus of the column are gone (design layers-one-list): the circles open their group (design
        // circle-face-and-group), All layers opens the list
        const popups = [...group.querySelectorAll('button[aria-haspopup]')];
        expect(popups.map((button) => button.getAttribute('aria-label'))).toEqual([
            'OpenFreeMap Outdoor',
            'Google Map',
            'Google Satellite',
            'All layers',
        ]);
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
                'Satellite by date',
            ]);
    });

    test('Отмывки в столбце нет', async () => {
        const { map } = await renderApp(tiles);
        await expect.poll(names).toHaveLength(3);
        expect(page.getByRole('button', { name: 'Relief shading' }).elements()).toHaveLength(0);
        const switcher = await openSwitcher();
        await switcher.getByRole('checkbox', { name: 'Relief shading' }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Hs']);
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

describe('Круг помнит выбор типа', () => {
    async function pickSentinel(map: Awaited<ReturnType<typeof renderApp>>['map']) {
        await pick('Sentinel-2 cloudless');
        await expect.poll(() => mapLayerIds(map)).toEqual(['S2']);
        await page.getByRole('button', { name: 'OpenFreeMap Outdoor', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
    }

    test('Круг возвращает выбор', async () => {
        const { map } = await renderApp(tiles);
        await pickSentinel(map);
        expect(names()).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Sentinel-2 cloudless']);
        await page.getByRole('button', { name: 'Sentinel-2 cloudless', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['S2']);
    });

    test('Кнопка хитмэпа помнит выбор', async () => {
        const { map } = await renderApp(tiles);
        await pick('Strava heatmap (run)');
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sr']);
        await page.getByRole('button', { name: 'Strava heatmap (run)', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of']);
        await page.getByRole('button', { name: 'Strava heatmap (run)', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['Of', 'Sr']);
        expect(heatmapButton()?.getAttribute('aria-label')).toBe('Strava heatmap (run)');
    });

    test('Память после перезагрузки', async () => {
        const first = await renderApp(tiles);
        await pickSentinel(first.map);
        await cleanup();
        const { map } = await renderApp(tiles);
        await expect.poll(names).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Sentinel-2 cloudless']);
        await page.getByRole('button', { name: 'Sentinel-2 cloudless', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['S2']);
    });

    test('Откат не меняет память', async () => {
        // both basemaps before OpenStreetMap in the chain OpenFreeMap → Tracestrack → OpenStreetMap are unavailable
        const unavailable = new URL('/__status__/503/tile.png', location.href).href;
        tiles.respond(/^https:\/\/tiles\.openfreemap\.org\/planet$/, unavailable);
        tiles.respond(/tracestrack/, unavailable);
        const { map } = await renderApp(tiles);
        await expect.poll(() => mapLayerIds(map)).toEqual(['O']);
        // OpenStreetMap is on the map, so the standard map circle is marked
        expect(names()).toEqual(['OpenFreeMap Outdoor', 'OpenStreetMap', 'Google Satellite']);
        expect(pressed()).toEqual(['false', 'true', 'false']);
        await page.getByRole('button', { name: 'Google Satellite', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['L']);
        await page.getByRole('button', { name: 'Google Map', exact: true }).click();
        await expect.poll(() => mapLayerIds(map)).toEqual(['G']);
    });

    test('круг во время отката выбирает подложку пользователя, а не подложку отката', async () => {
        tiles.respond(
            /^https:\/\/tiles\.openfreemap\.org\/planet$/,
            new URL('/__status__/503/tile.png', location.href).href,
        );
        const { map } = await renderApp(tiles);
        // OpenFreeMap is unavailable: Tracestrack is on the map, the topo map circle is marked, but its target is
        // OpenFreeMap
        await expect.poll(() => mapLayerIds(map)).toEqual(['Tt']);
        expect(pressed()).toEqual(['true', 'false', 'false']);
        expect(names()).toEqual(['OpenFreeMap Outdoor', 'Google Map', 'Google Satellite']);
        await page.getByRole('button', { name: 'OpenFreeMap Outdoor', exact: true }).click();
        // the click tries OpenFreeMap again; Tracestrack does not become the selection, neither in the address nor in
        // the circle memory
        await expect.poll(() => location.hash).toContain('l=Of');
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
        expect(saved.selection.base).toBe('Of');
        expect(saved.quickLayers?.Of).not.toBe('Tt');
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
        await expect.poll(glass).not.toBe(usual);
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
