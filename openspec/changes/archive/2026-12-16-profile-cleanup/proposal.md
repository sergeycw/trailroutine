# Proposal

## Why

The design audit of 2026-12-14 (change 9 of 12) found that the elevation profile repeats and alarms. The screen shows the length three times with different precision: `15.7 km` in the editor row and on the button, `15.65 km` in the panel. The summary gives slopes in degrees, the legend and the cursor in percent. A usual mountain hike has slopes of 10–25 %, so the graph is almost all red and tells nothing.

## What Changes

- The open panel has a header in place of the profile button: the name, four numbers (length, ascent, descent, maximum height) and a cross at the right end. The other numbers are behind `More`.
- The graph takes the full width of the panel.
- The profile button has no numbers, only its name. It shows while the profile of the edited track is closed.
- The slopes of the summary are in percent and come from the same sections as the colors of the graph.
- The slope colors are one muted blue hue from light to dark.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the profile panel, its summary, its button and its colors.

## Impact

`web/src/elevation/` (`ElevationProfile.tsx`, `profile.ts`, `format.ts`), `web/src/map/MapActions.tsx`, `web/src/index.css` (the colors `slope-0` to `slope-5`). No change in the services.
