# Show the direction, the ends and the hover of a track at rest

## Why

A track that is not in editing is a plain line. The user does not see where it starts, where it ends and in which direction it goes. A click on the line selects the track, but nothing shows this before the click (design audit 2026-12-14, change 8).

## What Changes

- A visible track has a green start marker and a red finish marker, in the colors of the editor.
- Arrows along the line show the direction of travel.
- A line under the mouse pointer glows, and the cursor is a pointer.

## Capabilities

### Modified Capabilities

- `tracks`: a new requirement «Track at rest».

## Impact

`web/src/tracks/style.ts`, `web/src/tracks/arrow-image.ts`, `web/src/routing/MapEditor.tsx`, `web/src/map/BaseMap.tsx`. No new network requests.
