# Proposal

## Why

A tester (feedback of 2026-12-30) gave two comments. The row `Save to your account` under the track list looks strange and takes much space. It is not clear how to save a route in the account: the save is a small bookmark without a word. The research [account-place](../../../research/account-place.md) compared four flows, and the owner selected flow A.

## What Changes

- The track card has one labelled place for the account: `Save`, `Saved` or `Save changes`. The bookmark and the amber row «Unsaved changes» go away.
- `Save as new route` moves to the `...` menus. The menu of a row in the track list can save the track too.
- The header of `Tracks` has `Sign in`, or `Saved` with the number of routes. The row under the list goes away. After `Sign in` the saved routes open.
- The page of a route from a link has `Add to tracks` in the place of `Save`. The notice becomes «Route not added» with `Add`.
- The text «Only in this browser» shows only to a person without an account.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `account-interface`: the save in the card and in the menus, the way to the saved routes
- `tracks`: the card, the text about the storage, a loaded track
- `route-page`: the name of the action that keeps a received route
- `route-editing`: the same name in one scenario

## Impact

`web/src/account/`, `web/src/tracks/` (`TrackCard.tsx`, `TrackList.tsx`, `TrackMenuItems.tsx`), `web/src/route-page/`. The account service, the links, the saved tracks, the saved routes and the names of the statistics events do not change.
