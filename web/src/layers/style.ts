import type { GeoJSONSourceSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { PROFILE_LAYERS, PROFILE_SOURCES } from '@/elevation/style';
import { EDIT_LAYERS, editSources } from '@/routing/edit-style';
import type { RouteEditState } from '@/state/store';
import type { Track } from '@/tracks/model';
import { TRACK_LAYERS, trackSources } from '@/tracks/style';
import { type LayerDef, SHADE_CODE } from './catalog';
import { CONTOUR_ELEVATION, CONTOUR_LAYER, CONTOUR_LEVEL } from './contours';
import { farPlacesLayers, farPlacesSources } from './far-places';
import { farTrailsLayers, farTrailsSources } from './far-trails';
import { outdoorLayers } from './outdoor';
import { type TerrainParts, terrainLayers, terrainSources } from './terrain';

// The map style from the layers that are on: the basemap at the bottom, the overlays in the catalog stacking order, not
// in the order in which they were turned on (titlesByOrder of the old client). One source and one layer per code (the
// contour lines also have labels, dated imagery has one source for each GIBS layer), id = code: when the selection
// changes, react-maplibre gives the new style to setStyle with diff, and the sources that stayed do not reload.
// Under the layers is a gray background, as in the old client: while the tiles load or after a basemap change, it
// shows, not a white page (owner decision, change gray-map-background). The tracks are above all layers
// (src/tracks/style.ts), the edited line is above them (src/routing/edit-style.ts); the selected section of the
// elevation profile is under the tracks (src/elevation/style.ts). The map builds their sources (overlay) itself and
// memoizes them separately: the MapLibre style diff compares the GeoJSON data of all sources on each update.
export function overlaySources(
    tracks: readonly Track[] = [],
    edit: { state: RouteEditState | null; color: string; drag: number | null } | null = null,
): Record<string, GeoJSONSourceSpecification> {
    const skip = edit?.state ? { trackId: edit.state.trackId, segment: edit.state.segment } : null;
    return {
        ...trackSources(tracks, skip).sources,
        ...editSources(edit?.state ?? null, edit?.color ?? '', edit?.drag ?? null),
        ...PROFILE_SOURCES,
    };
}

function emptyOverlay() {
    return overlaySources();
}

export function buildStyle(
    layers: readonly LayerDef[],
    overlay: Record<string, GeoJSONSourceSpecification> = emptyOverlay(),
): StyleSpecification {
    const sorted = [...layers].sort(
        (a, b) => Number(a.isOverlay) - Number(b.isOverlay) || a.order - b.order || a.code.localeCompare(b.code),
    );
    return {
        version: 8,
        sources: {
            ...Object.fromEntries(sorted.flatMap(layerSources)),
            ...terrainSources(quietTerrain(sorted)),
            ...(sorted.some(isVectorBasemap) && { ...farPlacesSources(), ...farTrailsSources() }),
            ...overlay,
        },
        layers: [BACKGROUND_LAYER, ...catalogLayers(sorted), ...PROFILE_LAYERS, ...TRACK_LAYERS, ...EDIT_LAYERS],
    };
}

// The quiet relief and contour lines of the vector basemap go inside its style, under the water, the roads and the
// labels (change outdoor-relief-in-style). The basemap is always first: sorted puts the overlays after it.
function catalogLayers(sorted: readonly LayerDef[]): LayerSpecification[] {
    const [base, ...overlays] = sorted;
    if (!base || !isVectorBasemap(base)) {
        return sorted.flatMap(layerSpecs);
    }
    return [
        ...outdoorLayers(
            base.code,
            terrainLayers(base.code, quietTerrain(sorted)),
            farTrailsLayers(base.code),
            farPlacesLayers(base.code),
        ),
        ...overlays.flatMap(layerSpecs),
    ];
}

// The quiet relief and contour lines of the vector basemap (terrain.ts): the overlay Ct draws the same contour lines
// stronger, so it replaces them
function quietTerrain(sorted: readonly LayerDef[]): TerrainParts {
    const vector = sorted.some(isVectorBasemap);
    return {
        relief: vector,
        contours: vector && !sorted.some((layer) => layer.isOverlay && layer.source.type === 'vector'),
    };
}

function isVectorBasemap(layer: LayerDef): boolean {
    return layer.source.type === 'vector' && !layer.isOverlay;
}

// #ddd is the background of .leaflet-container in leaflet.css 1.0.3 of the old client (src/ does not override it). The
// id does not overlap with the codes of the catalog layers and of custom layers (-cs…).
export const BACKGROUND_LAYER = {
    id: 'background',
    type: 'background',
    paint: { 'background-color': '#ddd' },
} as const satisfies LayerSpecification;

// Contour lines (design add-contour-lines, «Вид»). The color is orange-brown: the dark brown of topo maps is not
// visible on a satellite image in a forest. The main lines are thicker and have a number label without units; the font
// is a CSS family without glyphs, as the labels of track points (src/tracks/style.ts)
function contourLayers(code: string, zoom: { minzoom?: number }): LayerSpecification[] {
    return [
        {
            id: code,
            type: 'line',
            source: code,
            'source-layer': CONTOUR_LAYER,
            ...zoom,
            paint: {
                'line-color': 'rgba(200, 105, 30, 0.75)',
                'line-width': ['match', ['get', CONTOUR_LEVEL], 1, 1, 0.5],
            },
        },
        {
            id: `${code}-labels`,
            type: 'symbol',
            source: code,
            'source-layer': CONTOUR_LAYER,
            ...zoom,
            filter: ['>', ['get', CONTOUR_LEVEL], 0],
            layout: {
                'symbol-placement': 'line',
                'text-field': ['to-string', ['get', CONTOUR_ELEVATION]],
                'text-font': ['sans-serif'],
                'text-size': 10,
            },
            paint: {
                'text-color': 'rgb(120, 65, 20)',
                'text-halo-color': 'white',
                'text-halo-width': 1,
            },
        },
    ];
}

// Dated imagery (design add-dated-imagery): each template of a layer with dated is its own source and layer, from
// bottom to top; the top one has id = code, the lower ones code@index. «@» is not in the catalog codes and not in the
// base64url of custom layers (-cs…), so the layer code of a source id is the part before «@» (layerCodeOfSource: tile
// errors)
function datedIds(layer: LayerDef): string[] {
    const count = layer.source.tiles?.length ?? 0;
    return Array.from({ length: count }, (_, index) => (index === count - 1 ? layer.code : `${layer.code}@${index}`));
}

export function layerCodeOfSource(sourceId: string): string {
    return sourceId.split('@')[0];
}

function layerSources(layer: LayerDef): [string, LayerDef['source']][] {
    if (!layer.dated) {
        return [[layer.code, layer.source]];
    }
    const tiles = layer.source.tiles ?? [];
    return datedIds(layer).map((id, index) => [id, { ...layer.source, tiles: [tiles[index]] }]);
}

// The layers of one code, without the vector basemap: catalogLayers builds that one (src/layers/outdoor.ts). The only
// other vector source is the contour line overlay (custom layers are raster). Layer ids with a suffix do not overlap
// with the codes of the catalog and of custom layers (-cs…)
function layerSpecs(layer: LayerDef): LayerSpecification[] {
    const zoom = layer.minZoom === undefined ? {} : { minzoom: layer.minZoom };
    if (layer.source.type === 'vector') {
        return contourLayers(layer.code, zoom);
    }
    const paint = {
        ...(layer.opacity !== undefined && { 'raster-opacity': layer.opacity }),
        // a new time draws all tiles of the shade again: a fade of each tile looks as a blink while the slider moves
        ...(layer.code === SHADE_CODE && { 'raster-fade-duration': 0 }),
    };
    const ids = layer.dated ? datedIds(layer) : [layer.code];
    return ids.map((id) => ({
        id,
        type: 'raster',
        source: id,
        ...zoom,
        ...(Object.keys(paint).length > 0 && { paint }),
    }));
}
