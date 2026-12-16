# Proposal

## Why

The design audit of 2026-12-14 found three places where the modes of the map mix. A click in the Street View mode opens a panorama and also selects the track line under it. The panorama and the elevation profile, one above the other, leave about half of the window height to the map. Each measurement with the ruler stays in the track list as a track «Ruler».

## What Changes

- While Street View is on, a free click on the map only searches for a panorama. Track lines and track points do not react to it.
- From a window width of 1200 px, the elevation profile and the panorama stand side by side.
- The ruler is a temporary measurement with straight legs. It goes away on Escape or on its check mark. «Keep as track» makes an ordinary track from it. It has no profile button.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `street-view`: the panorama on a click, the panorama panel.
- `tracks`: the ruler, the profile button, the name of a new track.
- `browser-routing-engine`: the ruler does not start the engine.

## Impact

`web/src/routing/` (`editing.ts`, `MapEditor.tsx`, `MapMenu.tsx`, the new `RulerPanel.tsx`), `web/src/bottom-panels.ts`, `web/src/tracks/model.ts` and the readers of the track list. No change in the services, in the links and in the saved data. The tracks «Ruler» of before stay in the list as they are.
