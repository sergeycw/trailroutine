## Why

The owner (2026-12-16) wants to see points of interest from very far zooms: near points as one sign, more signs when the map comes closer. The basemap tiles of OpenFreeMap have huts, campsites, water and viewpoints only from zoom 14, so the style alone cannot do it.

## What Changes

- From zoom 6 of the address, the default basemap shows huts and campsites. From zoom 10.5, it also shows shelters, drinking water and viewpoints.
- Near places of one kind are one sign: the icon of the kind and the number of places. A click on it opens the group.
- A new file with the places of the whole world, built from OpenStreetMap once a month and kept in R2.

## Capabilities

### New Capabilities

- `places-data`: the build of the file of places from OpenStreetMap.

### Modified Capabilities

- `map-layers`: places on the far zooms of OpenFreeMap Outdoor.
- `clone-hosting`: `/tiles/` also gives the file of places.

## Impact

- `scripts/places/` (new package with tests), the workflows `places tiles` and `check places`.
- `web/src/layers/far-places.ts` (new), `web/src/routing/MapEditor.tsx` (the click), the new dependency `pmtiles`.
- `workers/tiles`: one more key of the bucket.
- A new external service for the build only: QLever.
