# Proposal

## Why

The page of a route covers a third of the map each time the user looks at one of their own routes. The owner decided on 2026-12-29: the interface must be clean and leave as much room as possible for the map. The big page is only for a person who opens a link. An own route shows a small card.

## What Changes

- A click on a line or on a name in the list selects the track and shows a card: name, length, ascent, descent, `Edit`, `Profile`, `GPX`, `Share`, `More`, `Delete`. The big page does not open. A loaded file and the end of an edit show the card too.
- `Share` opens the dialog «Share route»: the description, the photos with a button to remove each one, `Cancel` and the main button (`Copy link`, or `Share` with the system sheet on a phone).
- A route goes to the server only after a press of the main button. Before, it went there each time its page opened.
- A link to one route opens the page with `Save`, `GPX` and close. `Save` puts the route in the list of this browser without a sign-in. Without `Save`, the route leaves the map, and the notice «Route not saved» can bring it back.
- The address `/r/<key>` shows only while the page is open.
- The bookmark of the account, «Unsaved changes» and «Only in this browser» are in the card.
- **BREAKING** for the interface: the page has no edit of the description and photos, no `Edit`, no `Delete` and no button of the link.

Old links, tracks in the browser and saved routes of accounts continue to work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `route-page`: who sees the page, its actions, its address, the save of a received route, the dialog «Share route»
- `tracks`: the card of the selected track, the source of its numbers, «Only in this browser»
- `route-editing`: an edit ends on the card
- `account-interface`: the bookmark is in the card, the menu of a saved route opens the dialog, the privacy page
- `shared-link-card`: the drawing of the picture starts in the dialog
- `web-client`: panels, fonts and corners name the card
- `map-search`, `clone-hosting`: the link comes from the dialog

## Impact

`web/src/route-page/`, `web/src/tracks/`, `web/src/account/`, `web/src/autosave/saved.ts` (new optional field `fromLink`, no new version of the record), `web/privacy.html`. The services and the format of a link do not change.
