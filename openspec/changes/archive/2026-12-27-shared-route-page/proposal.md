# Proposal

## Why

A link to a route opens the map with a small card. The person who gets the link does not see what the route is: there is
no text from the author, and the profile and the waypoints are behind buttons. The owner wants a page of a route, as in
komoot (2026-12-26).

## What Changes

- «Share route…» in the «Share» menu of the track card opens a dialog with a description and the button «Copy link».
- The link carries the description. A sign-in is not necessary.
- A link to one track opens the route panel: the name, the numbers, the description, the elevation profile and the
  waypoints. On a computer it is a panel on the left, on a phone it is a bottom sheet.
- The panel has «Edit a copy», «GPX» and «Share».
- A link to one track has no map view: the map shows the full route next to the panel.

Not in this change: photos, and the preview of the link in a messenger (`openspec/backlog.md`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the description of a track, the dialog «Share route», the route panel of a link to one track.

## Impact

- `web/src/shared-route/` (new), `web/src/tracks/` (nktk field 4, actions, card), `web/src/autosave/saved.ts`,
  `web/src/map/BaseMap.tsx`, `web/src/bottom-panels.ts`, `web/src/App.tsx`, `web/src/index.css`.
- The services do not change: the storage of links and the account keep `nktk` strings as they are.
