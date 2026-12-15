# Proposal

## Why

A tester reports that satellite imagery does not load, and the owner sees the same. The layer is «Satellite by date»: the map often stays gray. On production on 2026-12-15, the default date gave imagery on 5 of 20 tiles over Kazbegi, on 1 of 20 over the Altai and on 0 of 20 over Khibiny. The app also tells the user nothing about the gray map.

The owner also decided on 2026-12-15 to remove ESRI Satellite and Bing Satellite from the app.

## What Changes

- The dates of «Satellite by date» come from the HLS granule list of NASA, not from the scenes of Earth Search: the list has only the days for which the layer has imagery.
- The date button shows «No imagery here» when the map center has no imagery for the chosen date, for example after the user moves the map to a different region.
- **BREAKING** ESRI Satellite (`E`) and Bing Satellite (`I`) are removed. The satellite circle is Google Satellite, its menu has Google Satellite and Sentinel-2 cloudless. Old links and saved selections with `E` or `I` open Google Satellite.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: the source of the dates, the notice, the list of the satellite basemaps.

## Impact

`web/src/layers/` (`dated.ts`, `ImageryDate.tsx`, `catalog.ts`, `quick-layers.ts`, `selection.ts`, `settings.ts`, the thumbnail of the satellite circle), `scripts/layer-thumbnails.mjs`. The browser calls `cmr.earthdata.nasa.gov` in place of `earth-search.aws.element84.com`. No change in the Workers.
