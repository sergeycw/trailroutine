# Proposal

## Why

A tester (feedback of 2026-12-30) compares tracks with the map and the satellite layer. The tester switches a line on and off many times. Each press on the map closed the track list, and the list had to be opened again before each switch.

## What Changes

- A press on the map does not close the track list, on a computer and on a phone.
- The panel has a cross. The cross and the `Tracks` button close the panel. The button is blue while the panel is open.
- The panel hides while a line is drawn or edited, during a measurement and while track points are added. Then it comes back.
- On a wide window the card of the selected track is under the open list.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: how the track list closes, place of the track card
- `account-interface`: the list of the saved routes closes in the same way

## Impact

`web/src/TopBar.tsx`, `web/src/tracks/TrackList.tsx`, `web/src/tracks/CloseListButton.tsx`, `web/src/account/SavedRoutes.tsx`. The links, the saved tracks and the saved routes do not change.
