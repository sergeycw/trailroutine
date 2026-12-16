## Why

On the default basemap, the map comes first and the relief with the contour lines jumps in 1–2 seconds later. The owner (2026-12-16) does not want this switch: the map and the relief must appear together.

## What Changes

- The map tile, its relief and its contour lines appear at the same time, at the first load and when the map moves.
- The map waits for the relief not longer than 3 seconds. A relief that fails does not hold the map.
- The quiet relief and the quiet contour lines come from Mapterhorn, a CDN, not from AWS Terrain Tiles. «Relief shading» and «Contour lines» stay on AWS Terrain Tiles.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: the terrain of OpenFreeMap Outdoor appears with the map, and its data source changes.

## Impact

- `web/src/layers/outdoor-tiles.ts` (new), `terrain.ts`, `contours.ts`, `web/src/map/`.
- A new external service: `tiles.mapterhorn.com`. The weekly check of the layer tiles covers it.
