# Proposal

## Why

The design audit of 2026-12-14 (change 7 of 12) found three places for layers. The basemaps are in menus behind 16 px chevrons, the overlays are in `All layers`, and the content of both is in a dialog. The name `All layers` is not true. A user does not know what the satellite and the fire buttons do without a wait for the system tooltip.

## What Changes

- `All layers` has every layer: the basemaps with previews, dated imagery, custom basemaps, then the overlays with the Strava heatmaps. It is one flat list without group sections.
- A search field at the top of the list. It also finds the layers that are hidden in `Configure layers`.
- The chevrons and their menus go away. The three circles, the heatmap button and the dated imagery button stay as quick choices.
- The name of a column button shows to the left of it when the pointer is over it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: the full list, the column buttons, the list settings; the column menus and the overlay sections are removed.
- `web-client`: the scenario about the row height has no circle menu.

## Impact

`web/src/layers/LayerSwitcher.tsx`, `QuickLayers.tsx`, `quick-layers.ts`, `ConfigureLayersDialog.tsx`, new `web/src/components/ui/tooltip.tsx`, eight more images in `web/src/layers/thumbnails/`, `scripts/layer-thumbnails.mjs`. The saved settings and the links do not change.
