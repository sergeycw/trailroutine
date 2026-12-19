# Proposal

## Why

Owner feedback of 2026-12-19: a circle on the right was a type with a hidden memory. A choice in `All layers` changed what the circle selects. Four attempts treated only the look of the circle: marks in the list, rings, the image of the circle and a group at the circle (archives `circle-layer-in-list` and `circle-face-and-group`). The owner rejected each of them: the logic stayed not obvious, and the group at the circle repeated the old menus of `quick-layer-menus`. A review by a second agent found the cause: one action did two things, it showed a map and it set the circle. The heatmap button had the same hidden memory.

## What Changes

- A circle is a pinned basemap. The user pins and unpins a basemap with a pin in its row of `All layers`. A choice of a basemap, a link and a fallback never change the circles.
- At least 1 and at most 4 pins, 3 on the first visit: OpenFreeMap Outdoor, Google Map, Google Satellite. At a limit the pin tells the reason.
- A circle is marked while its basemap is on the map. The group at the circle, the corner mark and the circle images in the section labels are removed.
- Old settings get as pins the basemaps that their circles showed.
- The Strava heatmap in `All layers` is the first overlay: the check box «Strava heatmap» (the same as the heatmap button) and radio buttons of the kind under it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: the circles, the pins, the heatmap in the list, the sections and Configure layers.

## Impact

`web/src/layers/quick-layers.ts`, `settings.ts`, `QuickLayers.tsx`, `LayerSwitcher.tsx`, `ConfigureLayersDialog.tsx`, `web/src/state/store.ts`, `web/src/App.tsx`, the research `openspec/research/basemap-circles.md`.
