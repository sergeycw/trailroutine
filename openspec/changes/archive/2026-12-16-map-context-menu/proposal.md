# Proposal

## Why

The design audit (2026-12-14, change 6) found two gaps. A right click on the empty map opens the menu of the browser, which has nothing for a map. And a track point needs six steps: end the edit, open the list, open the menu of the track, «Add point», a click, and a dialog that covers the full map.

## What Changes

- A right click or a long press on the empty map opens a menu: «Route from here», «Add point here», «Measure from here», «Street View here», «Copy coordinates».
- The name of a track point is a small field at the point, with the presets Water, Camp, Pass and Hut. The dialog «Point name» goes away.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the menu of the empty map.
- `tracks`: a point from the map menu, the name field at the point.
- `street-view`: the search of a panorama from the map menu.

## Impact

`web/src/routing/MapEditor.tsx`, `MapMenu.tsx`, `editing.ts`, `web/src/tracks/PointNameOnMap.tsx` in place of `PointNameDialog`, `web/src/streetview/controller.ts`. No change in links and in the saved data.
