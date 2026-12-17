## Why

A user asked for different satellites, with ESRI as the sharpest one (feedback of 2026-12-16). Images of one place differ between providers in date, clouds and sharpness. The owner removed ESRI Satellite and Bing Satellite on 2026-12-15 and now brings them back (2026-12-17). Their known fault was gray gaps in places without detailed imagery.

## What Changes

- ESRI Satellite (`E`) and Bing Satellite (`I`) are in the group of the satellite circle and in `All layers`.
- A place without detailed imagery shows an enlarged image of a smaller zoom, not a gray gap.
- Links with `l=E` and `l=I` open these layers again, not Google Satellite.

## Capabilities

### Modified Capabilities

- `map-layers`: the layer catalog, the two satellites, and the end of the replacement with Google Satellite.

## Impact

- `web/src/layers/catalog.ts`, `quick-layers.ts`, `selection.ts`, two previews.
- `web/src/layers/sparse-tiles.ts` (new): the tile handler of the two layers.
