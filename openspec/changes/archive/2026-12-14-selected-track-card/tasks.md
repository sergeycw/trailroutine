# Tasks

- [x] 1.1 `web/src/state/store.ts`: `selected`, `selectTrack`, `tracksSaved`, `setTracksSaved`; unit tests in `store.test.ts`.
- [x] 1.2 `web/src/autosave/autosave.ts`: the flag `tracksSaved` follows the writes; unit test in `autosave.test.ts`.
- [x] 1.3 `web/src/elevation/controller.ts`: `stats` with the shared cache of whole-track elevations; unit tests in `controller.test.ts`.
- [x] 2.1 `web/src/routing/editing.ts`: `edit(trackId, segment)`, the selection at the start and the end of an edit; unit tests in `editing.test.ts`.
- [x] 2.2 `web/src/routing/MapEditor.tsx`: a click and a right click on a line of a track at rest select the track; a click past the lines and Escape clear the selection.
- [x] 2.3 `web/src/tracks/actions.ts`: a loaded track is selected, the map fits the tracks of a file; unit tests in `actions.test.ts`.
- [x] 3.1 `web/src/tracks/TrackCard.tsx`, `TrackMenuItems.tsx`, `TopBar.tsx`: the card and the shared menu items; the item «Edit» in the list menu.
- [x] 3.2 `web/src/tracks/TrackList.tsx`: the selected row, the footer «Saved in this browser».
- [x] 3.3 `web/src/tracks/style.ts`, `web/src/map/BaseMap.tsx`: the layer `tracks-selected`; unit tests in `style.test.ts` of `tracks` and `layers`.
- [x] 4.1 Browser tests of the scenarios in `TrackCard.browser.test.tsx`, `RouteEditor.browser.test.tsx` and `LineTools.browser.test.tsx`; the other browser tests and the e2e start an edit with «Edit». `check-web.yml` runs them with `npm test` and `npm run e2e`.
