# Proposal

## Why

The design audit of 2026-12-14 (change 10 of 12) found that a new visitor sees only a map and icons. Nothing on the screen says what the product is and how to start a route. The name of the product is only in the browser tab. The hint of the search bar is one long paragraph, and the button that opens a file is inside the track list.

## What Changes

- A small card under the top bar on the first visit: the three steps of a route and the way to open a file. Any action removes it, and it does not come back.
- The name `trailroutine` in the search capsule, to the left of the field.
- The hint of the empty search bar is three lines with icons. The line about files has the button `Open file`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the first visit card, the product name.
- `map-search`: the hint of the search bar.

## Impact

`web/src/TopBar.tsx`, `web/src/App.tsx`, `web/src/search/SearchBox.tsx`, `web/src/search/search.ts`, new `web/src/FirstVisitCard.tsx` and `web/src/first-visit.ts`. No change in the services and no new storage key.
