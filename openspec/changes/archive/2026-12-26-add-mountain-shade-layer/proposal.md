## Why

A hiker wants to know which slopes are in the sun and which are in the shade at the hour of the walk. The map does not show it. The overlay «Relief shading» draws a fixed light from the north-west: it is not the real sun, and OpenFreeMap Outdoor has its own relief, so the overlay is not necessary (owner, 2026-12-26).

## What Changes

- New overlay «Mountain shade» (`Sh`): the shade that the mountains make at a chosen date and time, at any place in the world.
- New control at the bottom of the map while the overlay is on: the date and a time slider, in the local time of the map center.
- **BREAKING** The overlay «Relief shading» (`Hs`) is removed. An old link with `Hs` opens without it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: new overlay and its control, no «Relief shading», the scenarios that used it.

## Impact

- `web/src/layers/` (catalog, style, new `shade/`), `web/src/map/MapActions.tsx`, `web/src/map/maplibre.ts`, the store.
- New data file `web/src/layers/shade/zones.ts` (412 KB, loaded only when the overlay is on): time zone borders, made by `scripts/time-zones.mjs`. No new dependency.
- `scripts/layer-tiles-check.mjs`, `docs/architecture/`, `AGENTS.md`.
- More requests to AWS Terrain Tiles, only while the overlay is on. No own backend.
