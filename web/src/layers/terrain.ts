import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
// with the extensions: scripts/layer-thumbnails.mjs loads this module in Node, which does not add them
import { CONTOUR_MIN_ZOOM } from './catalog.ts';
import { CONTOUR_LAYER, CONTOUR_LEVEL } from './contours.ts';
import { OUTDOOR_TERRAIN_ATTRIBUTION, outdoorTiles } from './outdoor-tiles.ts';

// The quiet relief and contour lines of the basemap OpenFreeMap Outdoor (design quiet-outdoor-style): a part of its
// look, not overlays. The overlay Ct is the strong version of the contour lines and replaces the quiet ones.

// The sources have their own code, not the code of the basemap: an error of the basemap source starts the fallback to
// Tracestrack (App), and the map without the relief is still good. «@» as in the dated imagery (layerCodeOfSource)
export const TERRAIN_CODE = 'terrain';
const RELIEF_SOURCE = `${TERRAIN_CODE}@relief`;
const CONTOUR_SOURCE = `${TERRAIN_CODE}@contours`;

// One tile grid with the map tiles, so that the parts of a tile come together (outdoor-tiles.ts). OpenFreeMap has tiles
// up to zoom 14. For a map zoom, MapLibre rounds the tile zoom of a relief source and cuts the one of a vector source:
// between whole zooms the relief would have other tiles. A tile size of 512 * √2 moves the zoom by a half, and the
// rounding gives the same number as the cut
const MAX_ZOOM = 14;
const RELIEF_TILE_SIZE = 724;

export interface TerrainParts {
    relief: boolean;
    contours: boolean;
}

export function terrainSources({ relief, contours }: TerrainParts): StyleSpecification['sources'] {
    return {
        ...(relief && {
            [RELIEF_SOURCE]: {
                type: 'raster-dem',
                encoding: 'terrarium',
                tiles: [outdoorTiles('relief')],
                tileSize: RELIEF_TILE_SIZE,
                maxzoom: MAX_ZOOM,
                attribution: OUTDOOR_TERRAIN_ATTRIBUTION,
            },
        }),
        ...(contours && {
            [CONTOUR_SOURCE]: {
                type: 'vector',
                tiles: [outdoorTiles('contours')],
                minzoom: CONTOUR_MIN_ZOOM,
                maxzoom: MAX_ZOOM,
                attribution: OUTDOOR_TERRAIN_ATTRIBUTION,
            },
        }),
    };
}

// code is the code of the basemap: the layer ids are in its style, <code>-<name> (outdoor.ts)
export function terrainLayers(code: string, { relief, contours }: TerrainParts): LayerSpecification[] {
    const layers: LayerSpecification[] = [];
    if (relief) {
        layers.push({
            id: `${code}-relief`,
            type: 'hillshade',
            source: RELIEF_SOURCE,
            paint: {
                // igor makes the shadows softer than the other methods: flat land stays clean
                'hillshade-method': 'igor',
                'hillshade-exaggeration': 0.42,
                'hillshade-shadow-color': '#6f6a5a',
                'hillshade-highlight-color': 'rgba(255, 255, 255, 0.25)',
                'hillshade-accent-color': 'rgba(0, 0, 0, 0)',
            },
        });
    }
    if (contours) {
        // no elevation labels: the numbers on the lines were the first thing to remove (owner 2026-12-16)
        layers.push({
            id: `${code}-contours`,
            type: 'line',
            source: CONTOUR_SOURCE,
            'source-layer': CONTOUR_LAYER,
            minzoom: CONTOUR_MIN_ZOOM,
            paint: {
                'line-color': 'rgba(160, 130, 95, 0.3)',
                'line-width': ['match', ['get', CONTOUR_LEVEL], 1, 0.9, 0.45],
            },
        });
    }
    return layers;
}
