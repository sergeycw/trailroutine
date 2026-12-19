# Proposal

## Why

The monthly workflow «places tiles» failed on its first run on 2026-12-17: QLever answered `403` to the GitHub runner. The file `places.pmtiles` on prod is from the build on the Mac of 2026-12-16 and does not get new places. The build must not go around the refusal of a service.

## What Changes

- Huts, campsites, drinking water and viewpoints come from the layer `pois` of Layercake, the weekly open extract of OpenStreetMap in GeoParquet. The trails file already reads Layercake.
- The shelters come from one query to the Overpass API: Layercake has no `shelter_type`, and without it most shelters are bus stops.
- The QLever code goes away. The workflow timeout goes from 30 to 45 minutes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the behavior of spec `places-data` does not change, only the sources.

## Impact

`scripts/places/` (new `layercake.mjs` and `overpass.mjs`, the dependency `@duckdb/node-api`), `.github/workflows/places-tiles.yml`, `docs/architecture/ci-cd.md`.
