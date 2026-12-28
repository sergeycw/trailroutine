# Design

## Context

The list of saved routes holds names and small outlines. The line of a route comes from the account service only when
the user opens the route. The dialog `ShareRouteDialog.tsx` needs a track with its line.

## Decisions

- **Load the route first, then open the dialog.** The row shows the same progress as for opening a route. The
  alternative is an empty dialog that waits. It needs one more state in the dialog for one place only.
- **The loaded track does not go into the store.** The dialog gets it as a value, so the map and the autosave do not
  change. `routeToShare` of the account controller makes it.
- **The dialog shares the version in the account.** Changes on the map that are not saved do not go into the link. The
  list shows the saved version, and the track card shares the version on the map.
- **The description and the photos go into the link only.** The route in the account does not change. The alternative
  is to save them in the account, but the user did not press «Save».
- **One loading at a time.** While a route loads, a press on another route does nothing, as for opening.

## Risks / Trade-offs

- The description that the user writes is lost when the dialog closes. The user can open the route on the map and share
  it from there, and then the track keeps the description.
