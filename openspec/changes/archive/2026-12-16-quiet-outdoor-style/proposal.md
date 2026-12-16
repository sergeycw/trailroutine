# Quiet outdoor style for the default basemap

## Why

The default basemap OpenFreeMap Outdoor has too much detail of one strength: labels in two lines on each stream, unnamed peaks, park outlines, dark roads. The owner wants a clean vector outdoor map with names in Latin script (2026-12-16). Out of three variants on real tiles, the owner chose «A. Quiet».

## What Changes

- The colors are pale. The trails are the only warm bright lines, so a track of the user is easy to see.
- The style has its own quiet relief and thin contour lines without numbers. `Relief shading` and `Contour lines` stay as the strong versions.
- Names are in Latin script. Towns and villages also have the local name in small text. Without a Latin name, the label is the local name.
- There are fewer labels: no park outlines, unnamed peaks and town footways only on the detailed zooms, elevations without «m».
- A new track gets its name in Latin script too, as on the map.

## Capabilities

### Modified Capabilities

- `map-layers`: the look, the labels and the terrain of OpenFreeMap Outdoor.

## Impact

Only `web/`: `outdoor.ts`, `style.ts`, the new `terrain.ts`, the thumbnail of the basemap, tests. The default map now also requests relief tiles of AWS Terrain Tiles. Users with another saved basemap see no change.
