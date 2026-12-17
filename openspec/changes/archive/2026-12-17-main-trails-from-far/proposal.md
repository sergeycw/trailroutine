## Why

The owner (2026-12-17) wants to see trails when the map is zoomed out: they give the map relief and depth. Now the map has no trails at all below zoom 13 of the address, and only pieces of them at 13 and 14, because the tiles of OpenFreeMap do not have them.

## What Changes

- From zoom 9 to zoom 14 of the address, the default basemap shows the main trails: marked hiking routes and long trails. The farther the zoom, the longer a trail must be.
- The pieces of trails from the basemap tiles at zooms 13 and 14 go away. From zoom 15, the map stays as it is.
- A new file with the main trails of the whole world, built from OpenStreetMap once a month and kept in R2.

## Capabilities

### New Capabilities

- `trails-data`: the build of the file of trails from OpenStreetMap.

### Modified Capabilities

- `map-layers`: main trails on the far zooms of OpenFreeMap Outdoor; the footways of a town.
- `clone-hosting`: `/tiles/` also gives the file of trails.

## Impact

- `scripts/trails/` (new package with tests), the workflows `trails tiles` and `check trails`.
- `web/src/layers/far-trails.ts` and `pmtiles-protocol.ts` (new), `outdoor.ts`, `style.ts`.
- `workers/tiles`: one more key of the bucket.
- New external services for the build only: Layercake of OpenStreetMap US and the planet file in the open bucket of AWS.
