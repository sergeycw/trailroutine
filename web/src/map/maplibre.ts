import type { RequestTransformFunction } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { CONTOUR_PROTOCOL, SHADE_PROTOCOL, TERRARIUM_MAX_ZOOM, TERRARIUM_TILES } from '@/layers/catalog';
import { contourProtocol, terrainTiles } from '@/layers/contours';
import { PLACES_PROTOCOL, placesProtocol } from '@/layers/far-places';
import { TRAILS_PROTOCOL, trailsProtocol } from '@/layers/far-trails';
import { OUTDOOR_PROTOCOL, OUTDOOR_TERRAIN, outdoorProtocol } from '@/layers/outdoor-tiles';
import { shadeInWorker, shadeOnMainThread, shadeProtocol } from '@/layers/shade/protocol';
import { SPARSE_PROTOCOL, sparseProtocol } from '@/layers/sparse-tiles';
import { YANDEX_PROTOCOL, yandexProtocol } from '@/layers/yandex-tiles';

const TERRARIUM = { url: TERRARIUM_TILES, maxZoom: TERRARIUM_MAX_ZOOM, overzoom: 0 };

type MapLibre = typeof import('maplibre-gl');

// MapLibre 6 finds the worker through new URL(<variable>, import.meta.url), and the bundler does not see such a path:
// without setWorkerUrl, the map fails with «Worker failed to load» both in dev and in the build. The method for Vite is
// in the Installation section of the MapLibre documentation (?worker&url). The library loads lazily as a separate
// chunk, react-maplibre accepts the promise through mapLib. The tile protocols are registered before the first map style:
// MapLibre would give a tile with an unregistered protocol to fetch.
export const maplibre = import('maplibre-gl').then((lib) => {
    lib.setWorkerUrl(workerUrl);
    registerTileProtocols(lib);
    return lib;
});

// transformRequest, places and trails (the files in memory) are only for browser tests (src/test/render-app.tsx)
export function registerTileProtocols(
    lib: MapLibre,
    transformRequest?: RequestTransformFunction,
    places?: Parameters<typeof placesProtocol>[0],
    trails?: Parameters<typeof trailsProtocol>[0],
) {
    lib.addProtocol(SPARSE_PROTOCOL, sparseProtocol(lib.AJAXError));
    lib.addProtocol(YANDEX_PROTOCOL, yandexProtocol(lib.AJAXError));
    lib.addProtocol(PLACES_PROTOCOL, placesProtocol(places));
    lib.addProtocol(TRAILS_PROTOCOL, trailsProtocol(trails));
    lib.addProtocol(CONTOUR_PROTOCOL, contourProtocol(terrainTiles(TERRARIUM, transformRequest)));
    lib.addProtocol(
        SHADE_PROTOCOL,
        shadeProtocol(transformRequest ? shadeOnMainThread(transformRequest) : shadeInWorker()),
    );
    lib.addProtocol(OUTDOOR_PROTOCOL, outdoorProtocol(terrainTiles(OUTDOOR_TERRAIN, transformRequest), lib.AJAXError));
}
