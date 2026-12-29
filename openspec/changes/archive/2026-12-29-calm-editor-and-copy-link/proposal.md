## Why

The editor row has a download menu that the owner does not want there: a person downloads a route after the edit, not during it (owner 2026-12-29). The button «Share» of the route page is not clear: on a computer it opens a window of the system, and the owner does not understand what the button does (owner 2026-12-29).

## What Changes

- The editor row has no menu «Save track», on a computer and on a phone. The download is available after «Finish editing».
- On a computer the button of the link has the name «Copy link» and a link icon. One press copies the link and shows «Link copied». The share sheet of the system does not open there.
- On a phone with a share sheet the button stays «Share» and opens the sheet.
- The menu item of a saved route in the account follows the same rule, because it uses the same action.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the requirement «Export from the editor row» goes away.
- `route-editing`: the row on a narrow screen has no «Save track»; the download is available after the edit.
- `route-page`: the name and the action of the button of the link depend on the device.
- `account-interface`: the same for the menu item of a saved route.
- `clone-hosting`: the scenario of the link uses the new name of the button.

## Impact

- `web/src/routing/EditPanel.tsx`, `web/src/route-page/controller.ts` and `RoutePage.tsx`, `web/src/account/SavedRoutes.tsx`, their tests and `web/e2e/tracks.spec.ts`.
- Links, storage and the saved routes do not change.
- What opens after «Finish editing» does not change. A separate change returns the card of the track there (owner 2026-12-29).
