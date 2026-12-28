# Proposal

## Why

`Copy link` in the menu of a saved route copied a link at once. The link had no photos, and the user did not see what
the link holds. The change `one-share-entry` removed the same item from the menus of a track, but not from the saved
routes. The owner asked for the dialog in this place too (owner 2026-12-28).

## What Changes

- «Share route…» replaces `Copy link` in the menu of a saved route. It opens the dialog with the description and photos.
- The route does not appear on the map, as before.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `account-interface`: a saved route is shared through the dialog.

## Impact

- `web/src/account/`: `SavedRoutes.tsx`, `controller.ts`.
- `web/src/tracks/actions.ts` and `web/src/App.tsx`: the copy of a link from a stored line is not necessary now.
- Links that exist continue to work.
