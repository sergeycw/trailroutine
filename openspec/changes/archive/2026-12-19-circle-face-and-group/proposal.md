# Proposal

## Why

Owner feedback of 2026-12-19: a choice in `All layers` changes the basemap that a circle selects, and the circle does not show it. The ring in the list (archive `circle-layer-in-list`) did not solve it: the circle that the user presses still has the image of the first basemap of its group. The research [basemap-circles.md](../../research/basemap-circles.md) found no product that keeps an invisible memory on a button. The owner selected directions 1 and 2 of the research.

## What Changes

- The image of a basemap circle is the basemap that a press selects. A corner mark tells that the circle has a group.
- The pointer over a circle, the keyboard focus or a long press of a finger opens the group of the circle to the left of it: the basemaps of the group with images and names. The basemap of the circle has the outline. A choice selects the basemap and closes the group.
- The label of a section in `All layers` has the image that its circle has now.
- The ring of the circle basemap in `All layers` and its requirement are removed: the circle shows its basemap itself.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: «Превью подложек справа» and «Name of a column button» change, «Group of a basemap circle» is new, «The basemap of each circle in its section» is removed.

## Impact

`web/src/layers/QuickLayers.tsx`, `web/src/layers/LayerSwitcher.tsx`, `openspec/research/basemap-circles.md`.
