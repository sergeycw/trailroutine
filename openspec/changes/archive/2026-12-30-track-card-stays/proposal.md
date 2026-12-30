# Proposal

## Why

A tester (feedback of 2026-12-30) looks at the map near a selected route and presses the map. The card of the route disappears, and the tester must find the line again to go on with the route.

## What Changes

- A click on the map past the lines does not close the card of the selected track. The line stays highlighted.
- The cross of the card and the key Escape close the card. A click on another line shows the card of that track.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: what clears the selection of a track

## Impact

`web/src/routing/MapEditor.tsx`. The links, the saved tracks and the saved routes do not change.
