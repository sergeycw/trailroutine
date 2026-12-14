# Proposal

## Why

The design audit of 2026-12-14 found that a track has no state «selected». A click on a track line starts an edit at once, so a person who only looks at a track moves its points by accident. The person who opens a shared link sees a bare line: no name, no length, no actions. After «Finish editing» the length, the profile button and «Share» go away. Nothing tells the user that the tracks live only in this browser.

## What Changes

- **BREAKING** A click on a line of a track selects the track. It does not start an edit. An edit starts only by «Edit» (owner decision of 2026-12-14). A right click or a long press on a line of a track at rest selects the track too and opens no menu.
- The selected track has a card under the top bar: the name, the length, the ascent and the descent, the actions «Edit», «Profile», «Share», «More» and «Delete». The map highlights the lines of the selected track.
- A track from a link, a file or the search is selected at once. The map now fits the tracks of an opened file.
- The track stays selected after «Finish editing», so its numbers and «Share» stay on the screen.
- The text «Saved in this browser» is in the card and in the footer of the track list.
- The track menu of the list gets the item «Edit».

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: new requirements «Selected track», «Loaded track is selected», «Track card» and «Saved in this browser».
- `route-editing`: the requirements «Начало и конец редактирования» and «Меню опорной точки и линии» change: a click and a right click on a line of a track at rest select the track.
- `track-files`: the requirement «Импорт файлов треков» changes: the map fits the tracks of the file.

## Impact

`web/src/state/store.ts` (`selected`, `tracksSaved`), `web/src/routing/MapEditor.tsx` and `editing.ts`, `web/src/tracks/TrackCard.tsx` and `TrackMenuItems.tsx` (new), `TrackList.tsx`, `actions.ts`, `style.ts`, `web/src/elevation/controller.ts` (`stats`), `web/src/autosave/autosave.ts`, `web/src/TopBar.tsx`, `web/src/map/BaseMap.tsx`. The card sends one more request to the elevation API for each selected track.
