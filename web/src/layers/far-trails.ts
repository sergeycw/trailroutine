import type { AddProtocolAction, LayerSpecification, LineLayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { Source } from 'pmtiles';
// with the extensions: e2e loads this module in Node, which does not add them
import { ALL_TRAILS_ZOOM, PATH } from './outdoor.ts';
import { pmtilesProtocol } from './pmtiles-protocol.ts';

// The main trails on the far zooms of the basemap OpenFreeMap Outdoor (change main-trails-from-far). The basemap has all
// trails only from zoom 14, so the long ones come from our own file: scripts/trails builds it once a month from
// OpenStreetMap. The file itself has the choice: at each zoom, only the trails that are long enough on the screen.

export const TRAILS_PROTOCOL = 'trailroutine-trails';
// functions/tiles gives it from R2, next to the BRouter tiles
export const TRAILS_URL = '/tiles/trails.pmtiles';
// The source has its own code, as the places do (far-places.ts): an error of the file must not start the fallback to
// another basemap
export const TRAILS_CODE = 'trails';

// the zooms of scripts/trails/tiles.mjs
const MIN_ZOOM = 8;
const MAX_ZOOM = 13;

export function farTrailsSources(): StyleSpecification['sources'] {
    return {
        [TRAILS_CODE]: {
            type: 'vector',
            tiles: [`${TRAILS_PROTOCOL}://{z}/{x}/{y}`],
            minzoom: MIN_ZOOM,
            maxzoom: MAX_ZOOM,
        },
    };
}

// code is the code of the basemap: the layer ids are in its style, <code>-<name> (outdoor.ts)
export function farTrailsLayers(code: string): LayerSpecification[] {
    const line = (id: string, paint: LineLayerSpecification['paint']): LayerSpecification => ({
        id: `${code}-${id}`,
        type: 'line',
        source: TRAILS_CODE,
        'source-layer': 'trails',
        minzoom: MIN_ZOOM,
        // the path layer of the basemap takes over
        maxzoom: ALL_TRAILS_ZOOM,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint,
    });
    return [
        // a light edge: a thin line stays visible on the shadows of the relief
        line('far-trails-casing', {
            'line-color': '#fffaf0',
            'line-opacity': 0.45,
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2, 12, 3],
        }),
        line('far-trails', {
            'line-color': PATH,
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.75, 10, 0.9, 12, 1],
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.9, 10, 1.15, 12, 1.4, 13, 1.5],
        }),
    ];
}

// source is only for tests
export function trailsProtocol(source: string | Source = TRAILS_URL): AddProtocolAction {
    return pmtilesProtocol(TRAILS_PROTOCOL, source);
}
