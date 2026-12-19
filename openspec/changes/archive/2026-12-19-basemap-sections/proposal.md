# Proposal

## Why

Owner feedback of 2026-12-19 (screen recording): the old client had three clear groups of basemaps (topo maps, maps, satellite). Now there are three circles, and it is not clear which basemaps belong to which circle, or how to change the map of a circle. The owner selected variant A of three mockups: sections in `All layers`.

## What Changes

- Under `Basemaps` in `All layers`, the basemaps are in sections «Topo maps», «Maps» and «Satellite», one for each circle. The label of a section has the image of its circle.
- Dated imagery and custom basemaps belong to no circle: they are in the last section «Other».
- A choice in a section is the map of that circle: a click on the circle selects it. This behavior already exists (spec map-layers, «Круг помнит выбор типа»); the sections make it visible.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: a new requirement «Basemap sections of the circles».

## Impact

`web/src/layers/quick-layers.ts` (a title for each basemap group), `web/src/layers/LayerSwitcher.tsx`.
