## Why

On the page of a route the title shares one row with five buttons. A long file name does not fit and breaks inside a word. The page is a white column over the full height with straight corners, and no other panel of the app looks like this. The elevation profile of the page has no scale of distance (owner, 2026-12-29).

The owner compared three mock-ups and selected variant A, one floating panel.

## What Changes

- On a wide window the page is a floating glass panel at the left: up to 440 px wide, 12 px from the edges of the window, with the corner radius of the other panels. Its height follows the content, and the content scrolls when the window is too low.
- The buttons have their own row, which does not scroll. The title is below them at the full width, two lines at most. A press on a cut title shows all of it.
- On a phone the page is a floating sheet with the same gaps and corners. It keeps its three heights. A short page makes a short sheet.
- The photos are one block with a large photo also on a phone, and the number of the other photos is on the last one.
- The elevation profile has a scale of distance under the graph, on the page and in the panel at the bottom.
- The map fits the route into the part that the new panel does not cover.

Out of scope: the time when the page opens and the set of its buttons. Another change gives the user's own tracks a small card.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `route-page`: the place of the page, the title, the block of photos.
- `tracks`: the scale of distance of the elevation profile.

## Impact

- `web/src/route-page/`: `layout.ts`, `PageSheet.tsx`, `RoutePage.tsx`, `RoutePhotos.tsx`, `Description.tsx`, the new `RouteTitle.tsx`.
- `web/src/elevation/`: `ProfileGraph.tsx`, `profile.ts`.
- `web/src/route-3d/RouteView3d.tsx`, `web/src/account/SaveOnPage.tsx`, `web/src/index.css`: margins only.
- Links, stored tracks and saved routes do not change.
