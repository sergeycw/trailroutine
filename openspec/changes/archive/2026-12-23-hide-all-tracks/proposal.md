## Why

A user with several tracks can only hide them one by one. The user asked for a "hide all" button. The only shortcut today is Shift+click on a checkbox, and the interface does not show it.

## What Changes

- The header of the track list gets an eye button next to `Open file`.
- While a track is visible, the button hides all tracks. While all tracks are hidden, the button shows all tracks.
- The list header has no eye button while the list is empty.

The application does not restore the earlier set of visible tracks. "Show all" shows each track.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the track list hides and shows all tracks with one button.

## Impact

`web/src/tracks/TrackList.tsx`, `web/src/tracks/actions.ts` and their browser test.
