import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildCatalog } from './catalog';
import {
    COLUMN_OVERLAYS,
    DEFAULT_PINS,
    derivePins,
    isColumnButton,
    isPinnableOverlay,
    normalizeOverlayPins,
    normalizePins,
    OVERLAY_PINS_MAX,
    PINNABLE_OVERLAYS,
    QUICK_BASE_GROUPS,
    QUICK_OVERLAY_GROUPS,
    quickGroupOf,
    quickTarget,
    rememberQuickLayer,
    toggleOverlayPin,
    togglePin,
} from './quick-layers';

// The groups of All layers, the pins (design pinned-basemaps) and the heatmap kind. The describe titles are
// requirements of the spec map-layers.

const catalog = buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' });
const byCode = new Map(catalog.map((layer) => [layer.code, layer]));

describe('Меню слоёв столбца', () => {
    test('группы подложек — подложки каталога, каждая подложка кроме снимков по датам в одной группе', () => {
        const codes = QUICK_BASE_GROUPS.flatMap((group) => group.codes);
        expect(new Set(codes).size).toBe(codes.length);
        expect(codes.filter((code) => byCode.get(code)?.isOverlay !== false)).toEqual([]);
        // a new catalog basemap without a group fails the test: the decision "which circle" does not get lost
        const bases = catalog.filter((layer) => !layer.isOverlay && !layer.dated).map((layer) => layer.code);
        expect([...bases].sort()).toEqual([...codes].sort());
    });

    test('группа хитмэпов — оверлеи каталога, коды не пересекаются с подложками', () => {
        const codes = QUICK_OVERLAY_GROUPS.flatMap((group) => group.codes);
        expect(codes.filter((code) => byCode.get(code)?.isOverlay !== true)).toEqual([]);
        expect(codes.filter((code) => quickGroupOf(code)?.codes.includes(code) !== true)).toEqual([]);
        expect(codes.filter((code) => QUICK_BASE_GROUPS.some((group) => group.codes.includes(code)))).toEqual([]);
    });

    test('у каждой подложки групп есть превью: её можно закрепить кругом', () => {
        const codes = QUICK_BASE_GROUPS.flatMap((group) => group.codes);
        expect(codes.filter((code) => !existsSync(new URL(`./thumbnails/${code}.webp`, import.meta.url)))).toEqual([]);
    });
});

describe('Pinned basemaps', () => {
    test('Default pins', () => {
        expect(DEFAULT_PINS).toEqual(['Of', 'G', 'L']);
        // the circles go in the order of All layers; unknown codes, custom and dated basemaps, duplicates go away
        expect(normalizePins(['L', 'Otm', 'Hls', 'L', 'zz', 'Of'])).toEqual(['Of', 'Otm', 'L']);
        expect(normalizePins(['Hls'])).toEqual(['Of', 'G', 'L']);
        expect(normalizePins(['Of', 'Tt', 'Otm', 'Oso', 'Ocm'])).toEqual(['Of', 'Tt', 'Otm', 'Oso']);
    });

    test('Pin limits', () => {
        const four = togglePin(DEFAULT_PINS, 'Otm');
        expect(four).toEqual(['Of', 'Otm', 'G', 'L']);
        // at 4 pins a new pin does nothing: the same array
        expect(togglePin(four, 'Y')).toBe(four);
        expect(togglePin(four, 'G')).toEqual(['Of', 'Otm', 'L']);
        // the last pin stays
        const one = ['S2'];
        expect(togglePin(one, 'S2')).toBe(one);
        // only the basemaps of the groups have a pin
        expect(togglePin(DEFAULT_PINS, 'Hls')).toBe(DEFAULT_PINS);
    });

    test('Pins of old settings', () => {
        // the saved basemap is the circle of its group, the remembered basemaps are the circles of the other groups
        expect(derivePins('O', { G: 'Y', L: 'E' })).toEqual(['Of', 'O', 'E']);
        expect(derivePins('Hls', { Of: 'Otm', L: 'Sa' })).toEqual(['Otm', 'G', 'L']);
        expect(derivePins(undefined, {})).toEqual(['Of', 'G', 'L']);
    });
});

describe('Pinned overlays', () => {
    test('the codes with a pin are catalog overlays in the order of All layers, without the heatmap', () => {
        const overlays = catalog
            .filter((layer) => layer.isOverlay)
            .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code))
            .map((layer) => layer.code);
        expect(overlays.filter(isPinnableOverlay)).toEqual([...PINNABLE_OVERLAYS]);
        const heatmaps = QUICK_OVERLAY_GROUPS.flatMap((group) => group.codes);
        expect(heatmaps.filter(isPinnableOverlay)).toEqual([]);
    });

    test('Mountain shade has a button of the column and no pin', () => {
        expect(COLUMN_OVERLAYS).toEqual(['Sh']);
        expect(isColumnButton('Sh')).toBe(true);
        expect(isPinnableOverlay('Sh')).toBe(false);
    });

    test('Overlay pin limit', () => {
        const one = toggleOverlayPin([], 'Wh');
        expect(one).toEqual(['Wh']);
        // the order of the list, not the order of the presses
        const two = toggleOverlayPin(one, 'Ct');
        expect(two).toEqual(['Ct', 'Wh']);
        expect(two).toHaveLength(OVERLAY_PINS_MAX);
        // the same array: the settings are not written again
        expect(toggleOverlayPin(two, 'Gh')).toBe(two);
        // no minimum, unlike the basemaps
        expect(toggleOverlayPin(toggleOverlayPin(two, 'Ct'), 'Wh')).toEqual([]);
        const none: readonly string[] = [];
        for (const code of ['Sa', 'Sh', 'Np', 'Of', 'nothing']) expect(toggleOverlayPin(none, code)).toBe(none);
    });

    test('stored pins: only overlays with a pin, in the order of the list, 2 at most', () => {
        expect(normalizeOverlayPins([])).toEqual([]);
        expect(normalizeOverlayPins(['Ot', 'Sr', 'Of', 'Wh', 'Sh', 'Ct', 'Ct'])).toEqual(['Ct', 'Wh']);
    });
});

describe('Heatmap in All layers', () => {
    test('the kind is the heatmap that was on the map last; basemaps are not remembered', () => {
        const memory = rememberQuickLayer({}, 'Sr');
        expect(memory).toEqual({ Sa: 'Sr' });
        expect(rememberQuickLayer(memory, 'Sr')).toBe(memory);
        expect(rememberQuickLayer(memory, 'S2')).toBe(memory);
        expect(rememberQuickLayer(memory, 'Sh')).toBe(memory);
    });

    test('the button turns on the heatmap on the map, else the kind, else the first heatmap', () => {
        const heatmaps = QUICK_OVERLAY_GROUPS[0];
        expect(quickTarget(heatmaps, {}, undefined, heatmaps.codes)).toBe('Sa');
        expect(quickTarget(heatmaps, { Sa: 'Sb' }, undefined, heatmaps.codes)).toBe('Sb');
        expect(quickTarget(heatmaps, { Sa: 'Sb' }, 'Sw', heatmaps.codes)).toBe('Sw');
        // the kind is not in the list (unchecked in Configure layers): the first heatmap
        expect(quickTarget(heatmaps, { Sa: 'Sb' }, undefined, ['Sa'])).toBe('Sa');
    });
});
