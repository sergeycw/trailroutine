# Proposal

## Why

The dialog «Share route» shows photos to the author, but the link did not hold them: the page of the receiver looked for photos again. In a real check the two searches gave different photos. Thus the author shared one page, and the receiver saw another page.

The track card also repeats «Only in this browser» under the buttons. The mock-up that the owner selected does not have this line. The owner wants a small card and no extra text.

## What Changes

- A link holds the photos that the dialog showed when the search was complete.
- A link that the author made before the end of the search has no photos, as before: the page looks for them.
- The route of the author does not change, so a route of the account does not get «Unsaved changes».
- The card has no text «Only in this browser». The footer of the track list keeps it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `route-page`: photos in a link
- `tracks`: place of the text «Only in this browser»

## Impact

`web/src/route-page/` (the dialog and the controller), `web/src/tracks/TrackCard.tsx`, `web/src/tracks/TrackList.tsx`. The format of links does not change: it already has a field for photos.
