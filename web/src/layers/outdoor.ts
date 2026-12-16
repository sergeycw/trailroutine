import type {
    DataDrivenPropertyValueSpecification,
    ExpressionSpecification,
    FilterSpecification,
    FormattedSpecification,
    LayerSpecification,
} from 'maplibre-gl';
// with the extension: scripts/layer-thumbnails.mjs loads this module in Node, which does not add it
import { poiFilter, poiIcon } from './poi-icons.ts';

// The outdoor vector style of the basemap OpenFreeMap Outdoor (design add-vector-outdoor-style): the layers of the
// OpenMapTiles schema (https://openmaptiles.org/schema/) from the OpenFreeMap tiles. The style is a custom one, not
// Liberty: without glyphs and sprite, MapLibre 6 draws the labels with the system font, as the track labels
// (src/tracks/style.ts), and the app draws the few POI icons itself (layers/poi-icons.ts).
//
// Layer ids are <code>-<name>: the suffix does not overlap with the codes of the catalog and of custom layers (-cs…),
// as Ct-labels.

// The colors are quiet (variant A of the owner, 2026-12-16, design quiet-outdoor-style): the land is pale, so the lines
// of the user are the strongest thing on the map; next are the trails, which have the only warm bright color
const LAND = '#f8f5ee';
const WOOD = '#d3e6c3';
const GRASS = '#e7f0d8';
const WETLAND = '#e0ece6';
const ICE = '#f3f8fc';
const ICE_OUTLINE = '#9cc3e6';
const ROCK = '#efece6';
const SAND = '#f5eed9';
const FARMLAND = '#f5f2e8';
const RESIDENTIAL = '#ece7de';
const BUILDING = '#e0dacf';
const WATER = '#acd5ee';
const WATER_LABEL = '#4f83ab';
const BOUNDARY = '#b3a4b5';
const REGION_LABEL = '#9a8f9b';
const TRACK = '#b3906a';
const PATH = '#c4632f';
const RAIL = '#c4c0ba';
const ROAD_CASING = '#cdc5b8';
const ROAD_LABEL = '#777777';
const LABEL = '#3d3d3d';
const PEAK_LABEL = '#6b4a2f';
const HALO = 'rgba(255, 255, 255, 0.92)';
const FONT = ['sans-serif'];

// the size of the local name under the Latin name of a town, and of the marks of a peak
const SECOND_LINE_SCALE = 0.75;

// The name in Latin script (name:latin of the OpenMapTiles schema). Where OpenStreetMap has no Latin name, the local
// one: in Georgia almost each place has it, in Russia no street does
const LATIN: ExpressionSpecification = ['coalesce', ['get', 'name:latin'], ['get', 'name'], ''];
const LOCAL: ExpressionSpecification = ['coalesce', ['get', 'name'], ''];

// one line: peaks, rivers, streets and regions
export function labelText(): ExpressionSpecification {
    return LATIN;
}

// Towns and villages have the local name in small text under the Latin one: the user compares it with a road sign
export function placeText(): DataDrivenPropertyValueSpecification<FormattedSpecification> {
    return [
        'case',
        [
            'all',
            classIn('city', 'town', 'village', 'hamlet'),
            ['has', 'name:latin'],
            ['!=', LOCAL, ''],
            ['!=', LATIN, LOCAL],
        ],
        ['format', LATIN, {}, '\n', {}, LOCAL, { 'font-scale': SECOND_LINE_SCALE }],
        ['format', LATIN, {}],
    ] as unknown as ExpressionSpecification;
}

// Peaks and passes: the mark as text (there is no sprite), the name and the elevation in meters without the unit, as
// on paper maps. Without a name, the mark and the elevation
export function peakText(): DataDrivenPropertyValueSpecification<FormattedSpecification> {
    const line = (text: ExpressionSpecification) => ['case', ['==', text, ''], '', ['concat', '\n', text]];
    // ele can be fractional (2494.3 at the peak above Upper Lars): round to the meter
    const elevation = ['case', ['has', 'ele'], ['to-string', ['round', ['get', 'ele']]], ''] as ExpressionSpecification;
    return [
        'format',
        ['match', ['get', 'class'], 'saddle', ')(', '▲'],
        { 'font-scale': 0.8 },
        line(LATIN),
        {},
        line(elevation),
        { 'font-scale': 0.85 },
    ] as unknown as ExpressionSpecification;
}

function classIn(...classes: string[]): ExpressionSpecification {
    return ['match', ['get', 'class'], classes, true, false];
}

// line width by zoom: [zoom, px]…, exponential, as the road widths in the OpenMapTiles styles; px can depend on
// properties (river, country), but the zoom can be only in the outer expression
function width(...stops: (number | ExpressionSpecification)[]): ExpressionSpecification {
    return ['interpolate', ['exponential', 1.4], ['zoom'], ...stops] as ExpressionSpecification;
}

function river(main: number, other: number): ExpressionSpecification {
    return ['match', ['get', 'class'], 'river', main, other];
}

function country(main: number, other: number): ExpressionSpecification {
    return ['match', ['get', 'admin_level'], 2, main, other];
}

function placeSize(city: number, town: number, village: number, other: number): ExpressionSpecification {
    return ['match', ['get', 'class'], 'city', city, 'town', town, 'village', village, other];
}

const CASING = 1.2;

interface Road {
    name: string;
    classes: string[];
    color: string;
    // [zoom, px]… of the fill widths; the casing is CASING px wider
    widths: number[];
    minzoom: number;
}

// The transportation classes of the OpenMapTiles schema, from large to small; *_construction draw as the usual classes
const ROADS: Road[] = [
    {
        name: 'motorway',
        classes: ['motorway', 'motorway_construction'],
        color: '#f6bf82',
        widths: [5, 0.8, 10, 2.2, 14, 5, 18, 16],
        minzoom: 4,
    },
    {
        name: 'trunk',
        classes: ['trunk', 'primary', 'trunk_construction', 'primary_construction'],
        color: '#fadc9c',
        widths: [6, 0.6, 10, 1.8, 14, 4, 18, 14],
        minzoom: 5,
    },
    {
        name: 'secondary',
        classes: ['secondary', 'tertiary', 'secondary_construction', 'tertiary_construction'],
        color: '#ffffff',
        widths: [8, 0.4, 11, 1.2, 14, 3, 18, 12],
        minzoom: 8,
    },
    {
        name: 'minor',
        classes: ['minor', 'service', 'minor_construction', 'service_construction', 'busway', 'raceway'],
        color: '#ffffff',
        widths: [12, 0.3, 14, 1.4, 18, 9],
        minzoom: 12,
    },
];

// from bottom to top: the casings of all roads, then the fills, so the casings do not cut the crossings
function roadLayers(code: string): LayerSpecification[] {
    const base = (road: Road) => ({
        source: code,
        'source-layer': 'transportation',
        minzoom: road.minzoom,
        filter: ['all', classIn(...road.classes), ['!=', ['get', 'brunnel'], 'tunnel']] as FilterSpecification,
        layout: { 'line-cap': 'round', 'line-join': 'round' } as const,
    });
    const reversed = [...ROADS].reverse();
    return [
        ...reversed.map(
            (road): LayerSpecification => ({
                id: `${code}-${road.name}-casing`,
                type: 'line',
                ...base(road),
                paint: {
                    'line-color': ROAD_CASING,
                    'line-width': width(...road.widths.map((value, index) => (index % 2 ? value + CASING : value))),
                },
            }),
        ),
        ...reversed.map(
            (road): LayerSpecification => ({
                id: `${code}-${road.name}`,
                type: 'line',
                ...base(road),
                paint: { 'line-color': road.color, 'line-width': width(...road.widths) },
            }),
        ),
    ];
}

export function labelPaint(color = LABEL) {
    return { 'text-color': color, 'text-halo-color': HALO, 'text-halo-width': 1.4 };
}

// terrain: the relief and the contour lines (terrain.ts, style.ts). The style draws them above the land cover and under the water,
// the roads and the labels (change outdoor-relief-in-style).
// places: the places on the far zooms (far-places.ts), before the poi layer takes over
export function outdoorLayers(
    code: string,
    terrain: LayerSpecification[] = [],
    places: LayerSpecification[] = [],
): LayerSpecification[] {
    const source = { source: code };
    return [
        // vector tiles do not fill the land: the land background is an own style layer above the gray map background
        // (BACKGROUND_LAYER)
        { id: `${code}-land`, type: 'background', paint: { 'background-color': LAND } },
        {
            id: `${code}-landuse`,
            type: 'fill',
            ...source,
            'source-layer': 'landuse',
            filter: classIn('residential', 'suburb', 'neighbourhood', 'quarter', 'commercial', 'industrial', 'retail'),
            paint: { 'fill-color': RESIDENTIAL, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 12, 1] },
        },
        {
            id: `${code}-landcover`,
            type: 'fill',
            ...source,
            'source-layer': 'landcover',
            paint: {
                'fill-color': [
                    'match',
                    ['get', 'class'],
                    'wood',
                    WOOD,
                    ['grass', 'scrub'],
                    GRASS,
                    'wetland',
                    WETLAND,
                    'ice',
                    ICE,
                    'rock',
                    ROCK,
                    'sand',
                    SAND,
                    'farmland',
                    FARMLAND,
                    'transparent',
                ],
            },
        },
        ...terrain,
        {
            id: `${code}-glacier-outline`,
            type: 'line',
            ...source,
            'source-layer': 'landcover',
            minzoom: 9,
            filter: classIn('ice'),
            paint: { 'line-color': ICE_OUTLINE, 'line-width': 0.8, 'line-dasharray': [3, 2] },
        },
        {
            id: `${code}-water`,
            type: 'fill',
            ...source,
            'source-layer': 'water',
            filter: ['!=', ['get', 'brunnel'], 'tunnel'],
            paint: { 'fill-color': WATER },
        },
        {
            id: `${code}-waterway`,
            type: 'line',
            ...source,
            'source-layer': 'waterway',
            filter: ['!=', ['get', 'brunnel'], 'tunnel'],
            layout: { 'line-cap': 'round' },
            paint: {
                'line-color': WATER,
                // the zoom is outside: the style specification allows interpolate by zoom only in the top expression
                'line-width': width(8, river(0.8, 0), 11, river(1.5, 0.4), 14, river(3, 1), 16, river(6, 2.5)),
            },
        },
        {
            id: `${code}-building`,
            type: 'fill',
            ...source,
            'source-layer': 'building',
            minzoom: 15,
            paint: { 'fill-color': BUILDING, 'fill-opacity': 0.6 },
        },
        ...roadLayers(code),
        {
            id: `${code}-track`,
            type: 'line',
            ...source,
            'source-layer': 'transportation',
            minzoom: 11,
            filter: classIn('track'),
            paint: { 'line-color': TRACK, 'line-width': width(11, 0.7, 14, 1.4, 18, 2.6), 'line-dasharray': [5, 1.5] },
        },
        {
            // trails, footways, bridleways and cycleways are subclass in OpenMapTiles; a path is brighter than streets
            // on forest and meadows. The footways of a town come 2 zooms later: there they are noise, not trails
            id: `${code}-path`,
            type: 'line',
            ...source,
            'source-layer': 'transportation',
            minzoom: 12,
            filter: [
                'all',
                classIn('path'),
                ['!=', ['get', 'brunnel'], 'tunnel'],
                [
                    'any',
                    ['>=', ['zoom'], 14],
                    ['match', ['get', 'subclass'], ['footway', 'steps', 'pedestrian', 'cycleway'], false, true],
                ],
            ],
            paint: { 'line-color': PATH, 'line-width': width(12, 1, 14, 1.7, 18, 3), 'line-dasharray': [2.5, 1.2] },
        },
        {
            id: `${code}-rail`,
            type: 'line',
            ...source,
            'source-layer': 'transportation',
            minzoom: 8,
            filter: ['all', classIn('rail', 'transit'), ['!=', ['get', 'brunnel'], 'tunnel']],
            paint: { 'line-color': RAIL, 'line-width': width(8, 0.5, 14, 1.1, 18, 2.4) },
        },
        {
            id: `${code}-ferry`,
            type: 'line',
            ...source,
            'source-layer': 'transportation',
            filter: classIn('ferry'),
            paint: { 'line-color': WATER_LABEL, 'line-width': 1, 'line-dasharray': [4, 3] },
        },
        {
            id: `${code}-boundary`,
            type: 'line',
            ...source,
            'source-layer': 'boundary',
            filter: ['all', ['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
            layout: { 'line-join': 'round' },
            paint: {
                'line-color': BOUNDARY,
                'line-opacity': 0.55,
                'line-width': width(3, country(0.8, 0.3), 10, country(2, 0.8), 14, country(3, 1.5)),
                'line-dasharray': ['case', ['==', ['get', 'disputed'], 1], ['literal', [2, 2]], ['literal', [6, 2]]],
            },
        },
        {
            id: `${code}-waterway-labels`,
            type: 'symbol',
            ...source,
            'source-layer': 'waterway',
            minzoom: 12,
            layout: {
                'symbol-placement': 'line',
                'symbol-spacing': 500,
                'text-field': labelText(),
                'text-font': FONT,
                'text-size': 11,
            },
            paint: labelPaint(WATER_LABEL),
        },
        {
            id: `${code}-water-labels`,
            type: 'symbol',
            ...source,
            'source-layer': 'water_name',
            layout: { 'text-field': labelText(), 'text-font': FONT, 'text-size': 12, 'text-max-width': 8 },
            paint: labelPaint(WATER_LABEL),
        },
        {
            id: `${code}-road-labels`,
            type: 'symbol',
            ...source,
            'source-layer': 'transportation_name',
            minzoom: 14.5,
            layout: {
                'symbol-placement': 'line',
                'symbol-spacing': 450,
                'text-field': labelText(),
                'text-font': FONT,
                'text-size': 10,
            },
            paint: labelPaint(ROAD_LABEL),
        },
        ...places,
        // POI icons from zoom 14, where the OpenMapTiles poi layer starts (layers/poi-icons.ts); the name is optional and
        // goes away first when the place is crowded
        {
            id: `${code}-poi`,
            type: 'symbol',
            ...source,
            'source-layer': 'poi',
            minzoom: 14,
            filter: poiFilter(),
            layout: {
                'icon-image': poiIcon(),
                'icon-size': 0.9,
                'text-field': labelText(),
                'text-font': FONT,
                'text-size': 10,
                'text-max-width': 8,
                'text-offset': [0, 1.2],
                'text-anchor': 'top',
                'text-optional': true,
                'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
            },
            paint: labelPaint(),
        },
        {
            id: `${code}-peaks`,
            type: 'symbol',
            ...source,
            'source-layer': 'mountain_peak',
            // a peak without a name is only a number: it comes with the detailed zoom
            filter: ['all', classIn('peak', 'volcano', 'saddle'), ['any', ['has', 'name'], ['>=', ['zoom'], 14]]],
            layout: {
                'text-field': peakText(),
                'text-font': FONT,
                'text-size': 11,
                'text-max-width': 8,
                // air around the mark: in a ridge, the less important peaks go away
                'text-padding': 14,
                // OpenMapTiles rank: smaller is more important
                'symbol-sort-key': ['get', 'rank'],
            },
            paint: labelPaint(PEAK_LABEL),
        },
        {
            id: `${code}-places`,
            type: 'symbol',
            ...source,
            'source-layer': 'place',
            // the parts of a town and the named localities come with the detailed zoom
            filter: [
                'any',
                classIn('city', 'town', 'village', 'hamlet', 'island'),
                ['all', classIn('suburb', 'quarter', 'neighbourhood', 'locality'), ['>=', ['zoom'], 14]],
            ],
            layout: {
                'text-field': placeText(),
                'text-font': FONT,
                'text-size': [
                    'interpolate',
                    ['linear'],
                    ['zoom'],
                    6,
                    placeSize(13, 10, 9, 9),
                    10,
                    placeSize(16, 13, 11, 10),
                    14,
                    placeSize(20, 17, 14, 11),
                ],
                'text-max-width': 8,
                'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
            },
            paint: labelPaint(),
        },
        {
            id: `${code}-regions`,
            type: 'symbol',
            ...source,
            'source-layer': 'place',
            maxzoom: 9,
            filter: classIn('country', 'state'),
            layout: {
                'text-field': labelText(),
                'text-font': FONT,
                'text-size': ['match', ['get', 'class'], 'country', 14, 11],
                'text-transform': 'uppercase',
                'text-letter-spacing': 0.1,
                'text-max-width': 8,
            },
            paint: labelPaint(REGION_LABEL),
        },
    ];
}
