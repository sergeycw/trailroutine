# Remove the product name from the search capsule

## Why

The search capsule shows the name `trailroutine` to the left of the field. The owner (2026-12-16) wants a clean interface: the name is extra information, because the address of the page shows it.

## What Changes

- The search capsule has only the search field, on each screen width.
- The first visit card keeps the name in its title.

## Capabilities

### Modified Capabilities

- `web-client`: the requirement «Product name on the screen» goes away.

## Impact

`web/src/TopBar.tsx`, a comment in `web/src/search/SearchBox.tsx`, one browser test.
