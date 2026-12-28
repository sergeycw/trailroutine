# Proposal

## Why

A route has two different views today. The author gets a small card and the dialog «Share route…». The receiver of a link gets a panel with the description, the photos and the profile. The author does not see what the receiver gets, and a link needs four steps. The link also goes away from the address bar at the start of the app, so a person cannot copy it from there. The product owner approved one page for one route, for the author and for the receiver.

## What Changes

- One page shows one route. It replaces the track card and the dialog «Share route…». It opens from a click on a line, from a row of the track list, from a file with one track, from a link to one route and after `Done` in the editor.
- The address of the page is the link: `/r/<key>` stays in the address bar. The app stores the route when the page opens, and it puts a new address there after a change of the route.
- The page has the actions, the numbers, the photos, the description (the author edits it in place), the elevation profile and the points. On a phone it is a sheet with the map above it.
- The author removes a photo in the photo viewer. The link holds photos only after such a change. **A new optional field** in the `nktk` string says that the author removed all photos.
- One button «Share» replaces «Share route…» and «Copy link» of one track. It opens the share sheet of the system, or it copies the link.
- Back and Forward of the browser go between the map and the page.
- The page of a route that is already in the list opens that track. It does not add a second copy.
- The Privacy page says when a route goes to the server.

Old links, old stored routes and their messenger cards stay valid.

Not in this change: a 3D view, photos of the author, the relevance of the found photos, steps 2-6 of the UI kit.

## Capabilities

### New Capabilities

- `route-page`: the page of one route, its address, the upload of the route, sharing and the compatibility with old links

### Modified Capabilities

- `tracks`: the card, the panel of a link, the dialog and the photo choice go away; menus lose the items of the link
- `route-editing`: an edit ends on the page of the route
- `shared-link-card`: the short address stays in the address bar; the card goes after the upload
- `account-interface`: the bookmark and the unsaved changes are on the page; `Share` of a saved route
- `web-client`: the view is not in the address while the page is open
- `map-search`: a short link in the search, and one track from a link opens its page
- `clone-hosting`: the old address keeps the key of a short link

## Impact

- `web/src/route-page/` is new. `TrackCard.tsx`, `ShareRouteDialog.tsx`, `PhotoChoice.tsx` and `SharedRoute.tsx` go away.
- The store, the address sync, the track actions, the autosave record (optional field `link`), `nktk.proto` (optional field 6 of `Track`).
- More writes to the track storage: one for each new state of a route whose page opens. The limits of the Worker do not change.
- `web/privacy.html`, `AGENTS.md`, `docs/architecture/`, `openspec/backlog.md`.
