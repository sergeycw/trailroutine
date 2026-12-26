# Proposal

## Why

The user can pin basemaps to the column at the right, but not overlays. An overlay that the user turns on and off
often, for example Mountain shade, needs three presses each time: open `All layers`, press the row, close the list.

## What Changes

- Six overlays get a pin in `All layers`: Mountain shade, Contour lines, Google Hybrid, Waymarked Hiking Trails,
  Waymarked Cycling Trails and OpenStreetMap GPS traces.
- A pinned overlay is an icon button in the column, under the heatmap button. A press turns the overlay on or off.
- The user can pin 0 to 2 overlays. No overlay is pinned by default, so the interface of current users does not change.
- The limit of the basemap pins (1 to 4) does not change and does not count the overlays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: overlays can be pinned; the pin limits name the basemaps.

## Impact

- `web/src/layers/`: `quick-layers.ts`, `settings.ts`, `QuickLayers.tsx`, `LayerSwitcher.tsx`,
  `ConfigureLayersDialog.tsx`; `web/src/state/store.ts`.
- The layer settings in the browser get the field `pinnedOverlays`. Settings without the field stay valid.
