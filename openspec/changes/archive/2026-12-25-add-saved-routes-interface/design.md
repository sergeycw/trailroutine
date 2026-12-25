# Design

## Context

`workers/account` is live (archives `add-sign-in`, `add-account-routes`). It answers only to the origin `https://trailroutine.com`, with cookies. The app keeps tracks in the Zustand store and stores them in IndexedDB (archive `add-web-autosave`). The screens and their table are in `openspec/research/my-routes.md`.

## Goals / Non-Goals

**Goals:** all screens of the table; a person without a sign-in sees no difference except the bookmark and one row; no lost track in any failure.

**Non-Goals:** autosync, a check for a change on another device, a password, public routes, live links.

## Decisions

### The link between a track and its saved route is a field of the track

`Track.saved = {id, nktk}`, where `nktk` is the string of the last save. The autosave stores it as an optional field of the record; the version stays 1, because the reader skips records of other versions. «Unsaved changes» is `routeString(track) !== saved.nktk`. A flag «dirty» was rejected: an undo of an edit must return the filled bookmark, and only a comparison does this.

`routeString` is `saveNktk` without simplification. It ignores the distance ticks and the visibility: they are settings of the view. After an open of a route the app computes the string from the opened track again and does not store the string from the service: another version of the app can write the same track in another way.

A duplicate, a shared link and a file do not take the link.

### The bookmark is filled only for a route of the current account

A track is saved when it has the link, the person is not signed out, and the list of the account has the route. If the list is not known yet (offline), the link is enough. After a sign-out the links stay in the browser, so the next sign-in to the same account finds them. In another account the same track looks not saved, and a save makes a new route.

### No request without a sign-in

The session cookie belongs to another host, and the page cannot see it. The key `nakarte-web:account` = `1` says that this browser had a sign-in. Without the key the app does not ask the service at the start. The key has no email. An answer without a session removes the key.

### Google with a full redirect

A popup was rejected: on a phone it is a new tab, and blockers stop it. Before the redirect the app writes a marker to `sessionStorage`: the hash of the page, the purpose of the sign-in and the string of the track to save. The return address is the root of the site without a hash: the position of the map does not go to the service and to Google. At the start `main.tsx` reads the marker once, removes `?error=` and puts the hash back. The app finds the track with an equal string in the restored autosave. If the storage of the browser does not work, the app adds the track from the marker.

### A lost answer of the first save

A `POST` whose answer is lost can make a route that the app does not know. Before the next `POST` for that track the app loads the list and compares the routes with the same name and length. It takes an equal route in place of a second one.

### A deletion waits for the toast

The service has no operation that restores a route with its id. Thus the app hides the route at once and sends `DELETE` when the toast closes without `Undo`, or when the page closes (`keepalive`). If the deletion fails, the route returns to the list. The alternative, an immediate `DELETE` and a `POST` on `Undo`, can lose the route when the network fails between them.

### The outline is a compact string

The list shows a small picture of each line. The service keeps up to 1,000 printable ASCII characters. The app writes two characters for a point on a grid of 94 × 94 cells, a space between segments, and makes the line simpler until it fits. The picture keeps the proportions of the line on the map.

### The panel is a field of the store

`tracksPanel: null | 'tracks' | 'saved'` and `feedbackOpen` move from the components to the store: the sign-in opens the list, and the message about a closed account opens the feedback form.

### A wrong code clears the digits

The mockup keeps the six wrong digits. The app clears them: a person types the next code at once and does not delete the old one. The boxes stay red until the next digit.

### An open window takes the keys of the map

`MapEditor` listens to the keys of the page. When the focused button of a window becomes disabled, the focus goes to the page, and `Escape` closed the window and the track card under it. Now `MapEditor` ignores the keys while a dialog is open.

### The Privacy page is a static page of the build

`web/privacy.html` is a second entry of Vite with the CSS of the app and without its code. The page opens fast, and the consent screen of Google can link to it.

## Risks / Trade-offs

- [The Google app is in Testing: other people cannot sign in with Google] → the owner decides before the merge.
- [100 emails a day for all people] → the window says that codes are not available and points to Google.
- [The last save wins, and a change from another device is lost] → decision of the owner; `Save as new` keeps both.
- [The app cannot be checked against the live service from a dev server: `403`] → tests use a stub; the owner checks with his own sign-in after the deploy.
- [The marker holds a track up to about 2 MB in `sessionStorage`] → if the browser refuses it, the marker goes without the track, and the autosave has the track.

## Migration Plan

One PR. The service is already deployed. Rollback is a revert: old records of the autosave stay readable, because the old reader ignores the new field.

## Open Questions

None for the code. The state of the Google app is a decision of the owner before the merge.
