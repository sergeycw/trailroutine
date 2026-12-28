# Design

## Context

`TrackExportItems.tsx` holds the export items for three menus: the list, the card and the editor. The item for the
dialog `ShareRouteDialog.tsx` was in the card only.

## Decisions

- **Remove the quick item, do not teach it to find photos.** A search for photos takes 3 to 13 s. A menu item that
  copies a link after such a delay looks broken, and the author cannot remove a photo. The dialog shows both.
- **The item is first in the menu.** A link is the usual reason to open «Share».
- **Each owner of a menu renders the dialog outside the menu.** A closed menu unmounts its content, and a dialog in it
  would close at once. The items get a callback `onShare`.
- **The dialog holds a snapshot of the track.** The list is closed while a line is in editing, so the snapshot cannot
  become old there. In the editor the dialog gets the current track.
- **An edit in progress stays.** The dialog changes only `description` and `photos` of the track in the store.
- **«Copy link» does not wait for photos.** This is the present behaviour, and this change keeps it.

## Risks / Trade-offs

- A link without photos and without a description needs one more click. The owner accepts this.
- A reply of the router while the dialog is open in the editor starts the search for photos again. The line is then
  different, so the new search is correct.
