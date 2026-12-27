# Proposal

## Why

A link to a route in a messenger is a bare address: a messenger does not see the part of the address after `#`, and the
site has no preview tags. The person who gets the link does not know what it is. The owner asked for a card with a
picture of the route (2026-12-27).

## What Changes

- «Copy link» of one route gives a short address: `https://trailroutine.com/r/<key>`. Old links continue to work.
- The browser of the author draws a picture (the map with the route, the elevation profile below) and sends it to the
  track storage together with the name and the text of the card.
- A Pages Function answers `/r/<key>` with the page of the app and the preview tags of this route.
- The site itself gets preview tags and one common picture.
- A failure of the card never stops the copy of the link.

Not in this change: photos in the card, a new card after a route has changed (a new link has a new key and a new card).

## Capabilities

### New Capabilities

- `shared-link-card`: the address `/r/<key>`, the preview tags, the picture and how the author's browser makes it.

### Modified Capabilities

- `tracks`: the link to one route is `/r/<key>`.
- `track-storage`: the storage accepts a card of a stored track.
- `worker-limits`: a separate rate for cards, the function `/r/` is under the counter of Pages Functions.
- `account-interface`: the link to a saved route is `/r/<key>`.

## Impact

- `web/src/share-card/` (new), `web/src/tracks/` (`actions.ts`, `share.ts`, `import-url.ts`), `web/src/main.tsx`,
  `web/src/App.tsx`, `web/src/shared-route/ShareRouteDialog.tsx`, `web/index.html`, `web/public/card.jpg` (new).
- `workers/tracks/` (route `POST /card/<key>`), `functions/r/` (new), the root `wrangler.toml` (R2 binding `TRACKS`).
