import {
    createExpression,
    type Formatted,
    featureFilter,
    latest,
    type StylePropertySpecification,
    validateStyleMin,
} from '@maplibre/maplibre-gl-style-spec';
import { describe, expect, test } from 'vitest';
import { labelText, outdoorLayers, peakText, placeText } from './outdoor';
import { poiFilter, poiIcon } from './poi-icons';

// The object properties come from OpenFreeMap tiles (planet 20261004_113936_pt), decoded on 2026-10-12: z14 at
// Stepantsminda and z12 at Kazbek (design add-vector-outdoor-style, «Что проверено»)
const STEPANTSMINDA = {
    class: 'town',
    name: 'სტეფანწმინდა',
    'name:latin': 'Stepantsminda',
    'name:en': 'Stepantsminda',
    'name:ru': 'Степанцминда',
    'name:ka': 'სტეფანწმინდა',
};
const UPPER_LARS = { class: 'hamlet', name: 'Верхний Ларс', 'name:latin': 'Verkhniy Lars', 'name:ru': 'Верхний Ларс' };
const KAZBEK = {
    class: 'peak',
    name: 'მყინვარწვერი - Казбек',
    'name:latin': 'Kazbegi',
    'name:en': 'Kazbegi',
    'name:ru': 'Казбек',
    ele: 5054,
};
const KAZBEK_PASS = { class: 'saddle', name: 'Kazbekskiy pass', 'name:latin': 'Kazbekskiy pass', ele: 4478 };
// no Latin script: only the local name
const PASTUKHOVA = { class: 'peak', name: 'Пастухова', ele: 4312 };

const TEXT_FIELD = latest.layout_symbol['text-field'] as unknown as StylePropertySpecification;

// label lines: the format sections are joined and split at line breaks
function lines(expression: unknown, properties: Record<string, unknown>): string[] {
    const parsed = createExpression(expression, 'text-field', TEXT_FIELD);
    if (parsed.result !== 'success') {
        throw new Error(JSON.stringify(parsed.value));
    }
    const value = parsed.value.evaluate({ zoom: 14 }, { type: 'Point', properties } as never) as Formatted;
    return value.toString().split('\n');
}

describe('Latin labels of OpenFreeMap Outdoor', () => {
    test('Town in Georgia', () => {
        expect(lines(placeText(), STEPANTSMINDA)).toEqual(['Stepantsminda', 'სტეფანწმინდა']);
        expect(lines(placeText(), UPPER_LARS)).toEqual(['Verkhniy Lars', 'Верхний Ларс']);
    });

    test('Peak, river or street', () => {
        expect(lines(peakText(), KAZBEK)).toEqual(['▲', 'Kazbegi', '5054']);
        expect(lines(peakText(), KAZBEK_PASS)).toEqual([')(', 'Kazbekskiy pass', '4478']);
        expect(labelText()).toEqual(['coalesce', ['get', 'name:latin'], ['get', 'name'], '']);
        // a part of a town has one line, as a street
        expect(lines(placeText(), { ...STEPANTSMINDA, class: 'suburb' })).toEqual(['Stepantsminda']);
    });

    test('No Latin name', () => {
        expect(lines(placeText(), { class: 'village', name: 'Прогресс' })).toEqual(['Прогресс']);
        expect(lines(peakText(), PASTUKHOVA)).toEqual(['▲', 'Пастухова', '4312']);
    });

    test('the same name in both scripts is one line', () => {
        expect(lines(placeText(), { class: 'town', name: 'Chamonix', 'name:latin': 'Chamonix' })).toEqual(['Chamonix']);
        expect(lines(placeText(), { class: 'town', 'name:latin': 'Chamonix' })).toEqual(['Chamonix']);
    });

    test('a peak without a name has the mark and the rounded elevation', () => {
        expect(lines(peakText(), { class: 'peak' })).toEqual(['▲']);
        expect(lines(peakText(), { class: 'peak', ele: 2494.3 })).toEqual(['▲', '2494']);
    });
});

describe('Quiet details of OpenFreeMap Outdoor', () => {
    // MapLibre zoom: the address zoom is 1 more
    function shown(layerId: string, zoom: number, properties: Record<string, unknown>): boolean {
        const layer = outdoorLayers('Of').find((item) => item.id === layerId) as { filter?: never } | undefined;
        if (!layer?.filter) {
            throw new Error(`no filter: ${layerId}`);
        }
        return featureFilter(layer.filter, 'filter').filter({ zoom }, { type: 1, properties } as never);
    }

    test('Peak without a name', () => {
        expect(shown('Of-peaks', 13, { class: 'peak', ele: 2494 })).toBe(false);
        expect(shown('Of-peaks', 14, { class: 'peak', ele: 2494 })).toBe(true);
        expect(shown('Of-peaks', 10, KAZBEK)).toBe(true);
    });

    test('Footways of a town', () => {
        for (const subclass of ['footway', 'steps', 'pedestrian', 'cycleway']) {
            expect(shown('Of-path', 13, { class: 'path', subclass }), subclass).toBe(false);
            expect(shown('Of-path', 14, { class: 'path', subclass }), subclass).toBe(true);
        }
        expect(shown('Of-path', 12, { class: 'path', subclass: 'path' })).toBe(true);
        expect(shown('Of-path', 15, { class: 'path', subclass: 'path', brunnel: 'tunnel' })).toBe(false);
    });

    test('the parts of a town are on the detailed zooms', () => {
        expect(shown('Of-places', 13, { class: 'suburb', name: 'Vake' })).toBe(false);
        expect(shown('Of-places', 14, { class: 'suburb', name: 'Vake' })).toBe(true);
        expect(shown('Of-places', 8, STEPANTSMINDA)).toBe(true);
    });
});

describe('Подложка OpenFreeMap Outdoor', () => {
    test('стиль проходит проверку спецификации, без glyphs и sprite', () => {
        const layers = outdoorLayers('Of');
        const style = {
            version: 8 as const,
            sources: { Of: { type: 'vector' as const, url: 'https://tiles.openfreemap.org/planet' } },
            layers,
        };
        expect(validateStyleMin(style)).toEqual([]);
        expect(JSON.stringify(layers)).not.toMatch(/glyphs|sprite/);
        // the only icons are the POI icons that the app draws itself (layers/poi-icons.ts)
        expect(layers.filter((layer) => JSON.stringify(layer).includes('icon-image')).map((layer) => layer.id)).toEqual(
            ['Of-poi'],
        );
        // the land background is first, the labels are above the lines
        expect(layers[0].type).toBe('background');
        expect(layers.findIndex((layer) => layer.type === 'symbol')).toBeGreaterThan(
            layers.findLastIndex((layer) => layer.type !== 'symbol'),
        );
        for (const layer of layers) {
            expect(layer.id.startsWith('Of-')).toBe(true);
        }
    });
});

// POI properties as in OpenFreeMap tiles (z14 at Stepantsminda, decoded on 2026-11-07): class and subclass of the
// OpenMapTiles poi layer
describe('Значки мест для похода', () => {
    const ICON_IMAGE = latest.layout_symbol['icon-image'] as unknown as StylePropertySpecification;

    function icon(properties: Record<string, unknown>): string | null {
        const filter = featureFilter(poiFilter(), 'layers[0].filter');
        const feature = { type: 1, properties } as never;
        if (!filter.filter({ zoom: 14 }, feature)) {
            return null;
        }
        const parsed = createExpression(poiIcon(), 'layers[0].layout.icon-image', ICON_IMAGE);
        if (parsed.result !== 'success') {
            throw new Error(JSON.stringify(parsed.value));
        }
        return String(parsed.value.evaluate({ zoom: 14 }, feature));
    }

    test('Значки мест для похода', () => {
        expect(icon({ class: 'lodging', subclass: 'alpine_hut' })).toBe('poi-hut');
        expect(icon({ class: 'lodging', subclass: 'wilderness_hut' })).toBe('poi-hut');
        expect(icon({ class: 'shelter', subclass: 'shelter' })).toBe('poi-shelter');
        expect(icon({ class: 'campsite', subclass: 'camp_site' })).toBe('poi-campsite');
        expect(icon({ class: 'drinking_water', subclass: 'drinking_water' })).toBe('poi-water');
        expect(icon({ class: 'attraction', subclass: 'viewpoint' })).toBe('poi-viewpoint');
        // a hotel, a guest house and a shop are not for this map
        expect(icon({ class: 'lodging', subclass: 'hotel' })).toBeNull();
        expect(icon({ class: 'lodging', subclass: 'guest_house' })).toBeNull();
        expect(icon({ class: 'shop', subclass: 'convenience' })).toBeNull();
    });
});
