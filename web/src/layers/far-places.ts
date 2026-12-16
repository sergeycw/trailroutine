import type {
    AddProtocolAction,
    ExpressionSpecification,
    LayerSpecification,
    Map as MaplibreMap,
    StyleSpecification,
    SymbolLayerSpecification,
} from 'maplibre-gl';
import type { PMTiles, Source } from 'pmtiles';
// with the extensions: e2e loads this module in Node, which does not add them
import { labelPaint, labelText } from './outdoor.ts';
import { POI_ICON_PREFIX, POI_KINDS } from './poi-icons.ts';

// Huts, campsites, water and viewpoints on the far zooms of the basemap OpenFreeMap Outdoor (change places-from-far).
// The basemap has them only from zoom 14, so they come from our own file: scripts/places builds it once a month from
// OpenStreetMap, with near places of one kind already in one group. The browser reads the file in parts by Range.

export const PLACES_PROTOCOL = 'trailroutine-places';
// functions/tiles gives it from R2, next to the BRouter tiles
export const PLACES_URL = '/tiles/places.pmtiles';

// The source has its own code, not the code of the basemap, as the terrain does (terrain.ts): an error of the file must
// not start the fallback to another basemap
export const PLACES_CODE = 'places';

// the names of scripts/places/tiles.mjs
const SOURCE_LAYER = 'places';
// Farther, the names of countries hide most of the icons
const MIN_ZOOM = 5;
const MAX_ZOOM = 13;
// The poi layer of the basemap starts here and shows each place
const BASEMAP_ZOOM = 14;
// Water, viewpoints and shelters are many: they come when an area fills the screen (owner 2026-12-16). The tiles have
// them from zoom 9
const ALL_KINDS_ZOOM = 9.5;

export function farPlacesSources(): StyleSpecification['sources'] {
    return {
        [PLACES_CODE]: {
            type: 'vector',
            tiles: [`${PLACES_PROTOCOL}://{z}/{x}/{y}`],
            minzoom: MIN_ZOOM,
            maxzoom: MAX_ZOOM,
        },
    };
}

const COUNT: ExpressionSpecification = ['get', 'n'];
const GROUP: ExpressionSpecification = ['has', 'n'];
const KIND: ExpressionSpecification = ['get', 'kind'];
// 1240 places → «1.2k»
const COUNT_TEXT = [
    'case',
    ['>=', COUNT, 1000],
    ['concat', ['to-string', ['/', ['round', ['/', COUNT, 100]], 10]], 'k'],
    ['to-string', COUNT],
] as unknown as ExpressionSpecification;

const ICON: SymbolLayerSpecification['layout'] = {
    'icon-image': ['concat', POI_ICON_PREFIX, KIND],
    'icon-size': 0.9,
    // where icons are too close, a place to sleep is more important than a viewpoint
    'symbol-sort-key': ['match', KIND, ...POI_KINDS.flatMap(({ id }, index) => [id, index]), 99] as never,
};

function layerPair(id: string, kinds: readonly string[], minzoom: number): LayerSpecification[] {
    const common = { source: PLACES_CODE, 'source-layer': SOURCE_LAYER, minzoom, maxzoom: BASEMAP_ZOOM };
    const ofKinds: ExpressionSpecification = ['in', KIND, ['literal', [...kinds]]];
    const color = ['match', KIND, ...POI_KINDS.flatMap((kind) => [kind.id, kind.color]), '#3d3d3d'];
    return [
        {
            id,
            type: 'symbol',
            ...common,
            filter: ['all', ofKinds, ['!', GROUP]],
            layout: {
                ...ICON,
                'text-field': labelText(),
                'text-font': ['sans-serif'],
                'text-size': 10,
                'text-max-width': 8,
                'text-offset': [0, 1.2],
                'text-anchor': 'top',
                'text-optional': true,
            },
            paint: labelPaint(),
        },
        {
            id: `${id}-groups`,
            type: 'symbol',
            ...common,
            filter: ['all', ofKinds, GROUP],
            // the number is a part of the sign: without room for it, there is no icon either
            layout: {
                ...ICON,
                'text-field': COUNT_TEXT,
                'text-font': ['sans-serif'],
                'text-size': 11,
                'text-anchor': 'left',
                'text-offset': [1.15, 0],
            },
            paint: { ...labelPaint(), 'text-color': color as unknown as ExpressionSpecification },
        },
    ];
}

// code is the code of the basemap: the layer ids are in its style, <code>-<name> (outdoor.ts). MapLibre gives room to the
// last layers first: the places to sleep are above the rest, and a group is above a single place, which must not hide it
export function farPlacesLayers(code: string): LayerSpecification[] {
    return [
        ...layerPair(`${code}-near-places`, ['shelter', 'water', 'viewpoint'], ALL_KINDS_ZOOM),
        ...layerPair(`${code}-far-places`, ['hut', 'campsite'], MIN_ZOOM),
    ];
}

// The group of places under the cursor: its point and the zoom where it opens
export function placeGroupAt(
    map: Pick<MaplibreMap, 'getLayer' | 'queryRenderedFeatures'>,
    code: string,
    point: { x: number; y: number },
): { center: [number, number]; zoom: number } | null {
    const layers = farPlacesLayers(code)
        .map(({ id }) => id)
        .filter((id) => id.endsWith('-groups') && map.getLayer(id));
    if (layers.length === 0) {
        return null;
    }
    const [group] = map.queryRenderedFeatures([point.x, point.y], { layers });
    return group?.geometry.type === 'Point'
        ? { center: group.geometry.coordinates as [number, number], zoom: group.properties.z as number }
        : null;
}

// The handler of the tiles. The library loads with the first tile: the other basemaps do not need it. source is only
// for tests
export function placesProtocol(source: string | Source = PLACES_URL): AddProtocolAction {
    let file: Promise<PMTiles> | null = null;
    const open = () => {
        file ??= import('pmtiles').then((lib) => new lib.PMTiles(source));
        return file;
    };
    return async ({ url }, abortController) => {
        const [z, x, y] = url.slice(`${PLACES_PROTOCOL}://`.length).split('/').map(Number);
        try {
            const tile = await (await open()).getZxy(z, x, y, abortController.signal);
            // no tile: no places here, an empty answer and not an error
            return { data: tile?.data ?? new ArrayBuffer(0) };
        } catch (error) {
            // the library keeps a failed read of the header: without a new object, one lost request would hide the places
            // until a reload of the page
            if (!abortController.signal.aborted) {
                file = null;
            }
            throw error;
        }
    };
}
