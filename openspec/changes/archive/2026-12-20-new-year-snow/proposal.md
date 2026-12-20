# Proposal

## Why

Owner request of 2026-12-20: New Year snowflakes on the site. The snow must not distract the user and must not get in the way of the map. The feature must be easy to remove after the holidays.

## What Changes

- From December 20 to January 7, snow falls over the map for 6 s after the map loads, then fades out in 3 s.
- The snow is above the map and under the buttons and panels. It takes no clicks, drags or touches.
- No snow with the system setting to reduce motion.
- The whole feature is the folder `web/src/seasonal/` and one line in `App.tsx`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the New Year snow.

## Impact

`web/src/seasonal/` (new), `web/src/App.tsx`, `web/src/test/render-app.tsx` (option `now`), `openspec/backlog.md` (removal in January).
