## Why

A user measured a distance, pressed the blue check mark «Done» and lost the line (feedback 2026-12-18): «when you press Done, you expect it to save». In the editor, the same blue check mark saves the track. In the ruler, it drops the measurement, and the save is the quiet button «Keep as track».

## What Changes

- The blue button of the ruler saves the measurement as a track: a check mark with the label «Save», only the check mark below 640 px. Its name is «Save as track».
- A cross «Close ruler» in place of «Done» drops the measurement. Escape does the same.
- The item of the map menu is «Save as track».
- The measurement stays temporary until the user saves it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the buttons of the ruler.
- `route-editing`: the ruler row on a narrow screen.

## Impact

- `web/src/routing/RulerPanel.tsx`, `web/src/routing/MapMenu.tsx`; the tests of the ruler.
