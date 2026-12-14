# Proposal

## Why

The design audit of 2026-12-14 found that «Delete» and «Delete all tracks» remove tracks at once, without a confirmation and without a way back. The tracks live only in the browser, so one wrong click loses the work. In the track menu «Delete» is between «Reverse» and the elevation profile.

## What Changes

- A removal from the track menu and from the list menu («Delete all tracks», «Delete hidden tracks») shows a notice with the button «Undo» for 7 s. «Undo» puts the tracks back at their places in the list.
- «Delete» is the last item of the track menu, apart from the other items, in the destructive color. The two removal items of the list menu get the destructive color, and «Delete all tracks» is the last one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: new requirements «Undo of a track removal» and «Removal items of the menus».

## Impact

`web/src/tracks/actions.ts`, `web/src/tracks/TrackList.tsx`, `web/src/state/store.ts` (`restoreTracks`), `web/src/App.tsx` (a notice with an action button).
