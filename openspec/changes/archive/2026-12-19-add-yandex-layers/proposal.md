## Why

A user said on 2026-12-16 that the Yandex map is less cluttered than Google Map. The old client had the Yandex map (`Y`) and Yandex Satellite (`S`). The new client removed them because Yandex gives tiles in the EPSG:3395 projection, and MapLibre draws raster tiles only in Web Mercator. The owner asked to do it as the old client does (2026-12-19).

## What Changes

- Yandex map (`Y`) is in the group of the map circle, after Google Map, and in `All layers`.
- Yandex Satellite (`S`) is in the group of the satellite circle, and in `All layers`.
- Links with `l=Y` and `l=S` open these layers again.
- The roads and rivers of both layers are in the same place as on the other basemaps and on the tracks.

## Capabilities

### Modified Capabilities

- `map-layers`: the layer catalog, the two Yandex layers, the scenario of a link with only a removed layer.

## Impact

- `web/src/layers/catalog.ts`, `quick-layers.ts`.
- `web/src/layers/yandex-tiles.ts` (new): the tile handler of Yandex Satellite, registered in `src/map/maplibre.ts` and chained in `src/map/BaseMap.tsx`.
