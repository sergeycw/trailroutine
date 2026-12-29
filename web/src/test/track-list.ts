import type { FeatureCollection, LineString } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { page } from 'vitest/browser';
import '@/index.css';
import { saveNktk } from '@/tracks/nktk';
import { TRACK_LINES, TRACK_POINTS } from '@/tracks/style';

// The start of the browser tests of the track list in App on a real map; tiles are a fixture, the storage and the proxy
// are a fetch stub. The addresses in the tests have the raster basemap `l=O`: see `VIEW` in route-editor.ts.

export function track(name: string, fields: Partial<Parameters<typeof saveNktk>[0]> = {}) {
    return saveNktk({
        name,
        segments: [
            [
                { lat: 41.69, lng: 44.8 },
                { lat: 41.7, lng: 44.81 },
            ],
        ],
        points: [],
        ...fields,
    });
}

// data of the GeoJSON source of tracks (the style always has the sources, src/tracks/style.ts)
export function sourceData<T extends FeatureCollection>(map: MaplibreMap, id: string): T['features'] {
    const source = map.getSource(id);
    if (!source) {
        throw new Error(`нет источника ${id}`);
    }
    return (source.serialize() as { data: T }).data.features;
}

// features of track lines: one for each track segment (without route markup)
export function lines(map: MaplibreMap) {
    return sourceData<FeatureCollection<LineString>>(map, TRACK_LINES);
}

export function points(map: MaplibreMap) {
    return sourceData(map, TRACK_POINTS);
}

export function rows() {
    return page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');
}

export async function listMenu(item: string) {
    await page.getByRole('button', { name: 'Tracks menu' }).click();
    await page.getByRole('menuitem', { name: item }).click();
}
