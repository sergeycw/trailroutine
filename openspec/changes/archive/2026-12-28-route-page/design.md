# Design

## Context

The key of a stored route is the md5 of its `nktk` string (`tracks/share.ts`), so the browser knows the address before the upload. `/r/<key>` already opens a route, but `openShortLink` replaces it with `/#nktl=<key>` at the start. The receiver's panel (`SharedRoute.tsx`) is an overlay above the map. The storage accepts 10 track writes and 10 card writes in one minute from one address, and 2 MB for one body.

## Goals / Non-Goals

Goals: one page for the author and for the receiver; the address bar always has the link; each old link opens; no second copy of a route after a reload.

Non-goals: a 3D view, own photos, a new format of the stored routes.

## Decisions

### The page is an overlay, not a second screen

The map stays mounted and full size, and the page covers its left part (or its lower part on a phone). The map keeps its tiles and its WebGL context, and Back needs no new map. `fitPadding` puts the route in the free part. The alternative, a router with two screens, starts the map again on each step.

### The page state is in the store, the address follows it

`routePage` of the store is the track of the page, or a key whose route is not loaded. `route-page/address.ts` is the only code that writes the history. The code that opens or closes the page does not know about the address.

- Map to page: the app writes the map view into the current entry and pushes a new one.
- Page to page (a click on another line) and a new key: the app replaces the entry. So one Back always returns to the map.
- Page to map: the app calls `history.back()` when the page was pushed from the map; otherwise it replaces the entry. The view comes from `m=` of the entry. Layers stay as they are now: a person who changed the basemap on the page does not lose it.
- Edit: the app replaces the entry with the map address. After `Done` the page takes the same entry again.
- An old link (`#nktl=`, `nktk=`) without `m=`: the page replaces the entry, as at a start on `/r/<key>`. Nobody saw a map before it, so the way back shows the map with the route.

While the router still calculates a leg, the key is not final. The page opens at once, and its entry gets `/r/<key>` when the last leg is ready.

### `link` of a track

A track has an optional field `link`: `key`, `received` (the route came from a link and is not changed) and `stored` (the storage has it). The autosave keeps the field. `updateTrack` drops it when a field of the body changes.

- A reload of the page finds the track by its key and opens it. Without the field (a link that the previous version made) the app compares the calculated key of each track.
- A received route keeps the key of its link. A calculated key can differ, because the string of an old version can have another form.
- `stored` prevents a second upload of the same body.

### Upload on open, with a delay

This is the decision of the owner: a link in the address bar must work without a press of «Share». The upload starts one second after the last change, so a person who looks through ten tracks does not use the limit of 10 writes. The upload waits for the end of an edit and for the router. «Share» does not wait for the delay.

| Answer | Page |
|---|---|
| `200` | nothing shows |
| no connection | «The link does not work yet», the upload starts when the network returns |
| `429` | the same text, «Try again», and one automatic attempt after 60 s |
| `413` | «The route is too big for a link», no button |
| other | «The link does not work yet» and «Try again» |

The messenger card follows the first upload of a key. «Share» with the clipboard waits for the card, 6 s at most, as before. The share sheet does not wait: browsers open it only a short time after the press.

### Photos

Photos that the app finds stay in the page state and do not go into the track. So they do not change the address, and a better search shows better photos on old routes. When the author removes one photo, the track gets the list of the others, as before. When the author removes all photos, the list is empty. The present format cannot show the difference between an empty list and no choice. So `Track` gets the optional field 6, `photosRemoved`. The previous version of the app ignores it, and shows no photos, which is correct.

A string without this case has the same bytes as before, so it has the same key.

Known limit: an old link whose author removed all photos has no such sign. Its receiver sees the found photos.

### Old address of the site

On `nakarte-routing.pages.dev` the app still changes `/r/<key>` to `#nktl=<key>`: the move to the new address carries only the fragment.

## Risks / Trade-offs

- A route goes to the server when its page opens, also when nobody shares it. → The Privacy page says it. The key is not public, and nobody can list the keys.
- Each edit leaves an old version in the storage. → One body has a size of a few KB; an old link must keep its version.
- Two tabs of one browser share the autosave. → The field `link` has no new conflict, the last write wins as before.
- A page of the previous version in an open tab reads the new autosave record. → It ignores `link`, and its next write drops it; the app then calculates the key again.

## Migration Plan

No migration. Tracks in the browser and routes in the account get an address when their page opens for the first time. A rollback leaves valid links: the previous version opens each body that this version writes.
