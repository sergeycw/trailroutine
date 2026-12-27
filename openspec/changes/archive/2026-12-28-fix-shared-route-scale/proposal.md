# Proposal

## Why

On the page of a shared route, the scale and the attribution stand to the right of the panel. The panel is usually shorter than the window, so the two controls stand in the middle of the map with nothing next to them. The owner reported this as a bug on 2026-12-27.

## What Changes

- The scale and the attribution stay at the left edge of the map, as on the usual page.
- A tall panel ends above them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the place of the route panel.

## Impact

`web/src/index.css`, `web/src/shared-route/SharedRoute.tsx`.
