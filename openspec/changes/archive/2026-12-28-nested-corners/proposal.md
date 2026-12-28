# Proposal

## Why

Step 1 of the UI kit set the base radius to 20 px, and all other radii grew with it. Menus and popovers got 28 px, dialogs and toasts 36 px, but their padding stayed at 4-8 px and 16 px. The fields inside became capsules. The inner corners do not follow the outer corners, and the text of a menu is close to its edge. The change `panel-corners` corrected only the panels of the route zone. The owner reported the other surfaces on 2026-12-28 and asked to check all of them.

## What Changes

- Menus, popovers, the search results and the name field of a point: radius 20 px, padding 8 px, rows and fields inside 12 px.
- Dialogs: radius 28 px, padding 16 px, fields inside 12 px.
- Toasts and the bottom panels: radius 20 px.
- The panel of a shared route: radius 28 px on a desktop and on a phone, photos and rows inside 12 px.
- The rows of the track list and of the saved routes: radius 12 px.

Not in this change: the shape and the size of buttons, small labels on the map, and steps 2-6 of the UI kit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: corners inside menus, popovers and dialogs

## Impact

Classes in `web/src/components/ui/` and in the components with their own panels, one browser test. No data and no services change.
