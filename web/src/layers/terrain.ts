import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
// with the extensions: scripts/layer-thumbnails.mjs loads this module in Node, which does not add them
import {
    CONTOUR_MIN_ZOOM,
    CONTOUR_PROTOCOL,
    TERRAIN_ATTRIBUTION,
    TERRARIUM_MAX_ZOOM,
    TERRARIUM_TILES,
} from './catalog.ts';
import { CONTOUR_LAYER, CONTOUR_LEVEL } from './contours.ts';

// The quiet relief and contour lines of the basemap OpenFreeMap Outdoor (design quiet-outdoor-style): a part of its
// look, not overlays. The overlays Hs and Ct are the strong versions, and each one replaces its quiet part.

// The sources have their own code, not the code of the basemap: an error of the basemap source starts the fallback to
// Tracestrack (App), and the map without the relief is still good. «@» as in the dated imagery (layerCodeOfSource)
export const TERRAIN_CODE = 'terrain';
const RELIEF_SOURCE = `${TERRAIN_CODE}@relief`;
const CONTOUR_SOURCE = `${TERRAIN_CODE}@contours`;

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
                tiles: [TERRARIUM_TILES],
                // The tiles are 256 px, Hs shows them so. 512 takes the tiles of one zoom less: 4 times fewer, and they
                // are the same tiles that the contour lines load
                tileSize: 512,
                maxzoom: TERRARIUM_MAX_ZOOM,
                attribution: TERRAIN_ATTRIBUTION,
            },
        }),
        ...(contours && {
            [CONTOUR_SOURCE]: {
                type: 'vector',
                tiles: [`${CONTOUR_PROTOCOL}://{z}/{x}/{y}`],
                minzoom: CONTOUR_MIN_ZOOM,
                maxzoom: TERRARIUM_MAX_ZOOM,
                attribution: TERRAIN_ATTRIBUTION,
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
