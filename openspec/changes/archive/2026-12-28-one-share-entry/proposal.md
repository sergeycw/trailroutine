# Proposal

## Why

The «Share» menu had two items that gave a link to one track. «Share route…» gave a link with a description and photos.
«Copy link for track» gave a link without them. The names did not show the difference. The owner used the quick item
and did not see photos on the page of the route (owner 2026-12-28).

## What Changes

- Remove «Copy link for track» from all menus.
- Put «Share route…» in the menu of a track in the list and in the «Share track» menu of the editor. The track card has
  it already. The user can share a route from the list and does not have to open the route.
- «Save as GPX» and «Save as KML» stay. The link to all tracks in the menu of the list stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: one menu item gives a link to one track, and it is in the three menus of a track.

## Impact

- `web/src/tracks/`: `TrackExportItems.tsx`, `TrackMenuItems.tsx`, `TrackCard.tsx`, `TrackList.tsx`.
- `web/src/routing/EditPanel.tsx`.
- Links that exist continue to work. The format of a link does not change.
