# Proposal

## Why

The map attribution is open at each visit until the user moves the map. On a computer it is a long line over the map, on a phone it is two lines. The owner finds it annoying (2026-12-16).

## What Changes

- On the first visit of a browser, the attribution is open for 5 seconds after the map loads. Then it collapses into the (i) button with an animation.
- On later visits, the attribution is collapsed from the start.
- A map move by the user collapses it at once, as before. The (i) button opens it, and then it stays open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the requirement about the map attribution.

## Impact

`web/src/map/MapButtons.tsx`, `web/src/first-visit.ts`, `web/src/App.tsx`. No new storage key and no change in the services.
