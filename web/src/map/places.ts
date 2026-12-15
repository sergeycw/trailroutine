import type { Map as MaplibreMap } from 'maplibre-gl';
import { labelLanguage } from '@/layers/outdoor';
import { PEAK_REACH, type Place, SETTLEMENT_REACH } from '@/tracks/auto-name';

// The named places in the vector tiles that the map has loaded (the OpenMapTiles schema of the OpenFreeMap basemap):
// the name of a new track comes from them, with no request to a service (design live-route-stats). A raster basemap
// has no such tiles: the list is empty, and the track gets the date as its name.

// the layers of the schema and the reach of their places; the place classes that are regions, not places of a route
const PLACE_LAYERS: readonly (readonly [string, number])[] = [
    ['place', SETTLEMENT_REACH],
    ['mountain_peak', PEAK_REACH],
];
const REGIONS = new Set(['continent', 'country', 'state', 'province', 'ocean', 'sea']);

// The name as the map labels show it: the browser language, then the Latin script, then the local name
// (layers/outdoor.ts)
function placeName(properties: Record<string, unknown>, language: string): string | null {
    for (const key of [`name:${labelLanguage(language)}`, 'name:latin', 'name']) {
        const value = properties[key];
        if (typeof value === 'string' && value.trim()) {
            return value.trim();
        }
    }
    return null;
}

export function loadedPlaces(map: MaplibreMap | null | undefined, language: string): Place[] {
    // not isStyleLoaded: it is false while any layer loads a tile, and the user often clicks at that time
    const sources = map?.getStyle()?.sources;
    if (!map || !sources) {
        return [];
    }
    const places: Place[] = [];
    for (const [id, source] of Object.entries(sources)) {
        if (source.type !== 'vector') {
            continue;
        }
        for (const [sourceLayer, reach] of PLACE_LAYERS) {
            for (const feature of map.querySourceFeatures(id, { sourceLayer })) {
                const name = placeName(feature.properties, language);
                if (feature.geometry.type !== 'Point' || !name || REGIONS.has(String(feature.properties.class))) {
                    continue;
                }
                const [lng, lat] = feature.geometry.coordinates;
                places.push({ name, lat, lng, reach });
            }
        }
    }
    return places;
}
