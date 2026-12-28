# Proposal

## Why

The shade of the mountains is a feature that shows the value of the application, but a new user does not see it: the
layer is in `All layers`, and its button comes only after a pin. The owner decided on 2026-12-28 that the button is
always in the column, with the heatmap, the satellite and the list of layers, and that a user cannot pin or unpin it.

## What Changes

- The column always has a button of `Mountain shade`, directly under the heatmap.
- `Mountain shade` does not have a pin in `All layers`. Five overlays keep the pin, with the same limit of 2.
- A pin of `Mountain shade` in the saved settings is ignored and does not count in the limit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-layers`: the button of `Mountain shade` is permanent, and the pinned overlays do not include it.
- `web-client`: the capsule of the layers includes `Mountain shade`.

## Impact

`web/src/layers/quick-layers.ts`, `QuickLayers.tsx`, `LayerSwitcher.tsx` and their tests. The services, the links and
the format of the settings do not change.
