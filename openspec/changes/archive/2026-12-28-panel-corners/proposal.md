# Proposal

## Why

Step 1 of the UI kit made the corners of all panels rounder. The panels under the search row got a radius of 28 px, but their padding stayed at 8 and 12 px. In the card of the selected track, the name and the buttons stand too close to the corners. The owner reported this on 2026-12-28 and chose the look from four variants.

## What Changes

- The panels of the route zone have the base corner radius of the kit, 20 px: the track card, the track list, the saved routes, the search results, the first visit card, the rows of the editor, of the ruler and of the points, and the name field of a point.
- The track card and the first visit card have more padding, thus the content is clear of the corners.

Not in this change: menus, dialogs, the bottom panels, the panel of a shared route, and steps 2-6 of the UI kit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: corner radius of the panels in the route zone

## Impact

Classes of nine components in `web/src/`, one browser test. No data and no services change.
