# Proposal

## Why

The panel of a shared route shows numbers, a profile and a description. It does not show the place. The owner wants photos there, as on Komoot. Wikimedia Commons has free photos with coordinates for many trails.

## What Changes

- "Share route" looks for photos near the line on Wikimedia Commons. The author sees them and removes the ones that do not fit.
- The link keeps the photos that the author left. The reader sees them as a row in the route panel.
- A click opens a photo in full size with its author, its licence and its distance from the start. A dot on the map shows the place.
- The Privacy page names Wikimedia Commons.

Not in this change: own photos of the author, photos for links that were sent before, photos in GPX and KML files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: choice of photos in "Share route", photos in the `nktk` string and in the route panel.

## Impact

- `web/src/shared-route/`, `web/src/tracks/` (`photos.ts`, `nktk.ts`, `nktk.proto`), `web/src/autosave/saved.ts`, `web/src/state/store.ts`.
- New outside services in the browser: `commons.wikimedia.org` (search), `upload.wikimedia.org` (pictures). No key and no own backend.
- `web/privacy.html`, `docs/architecture/`, `AGENTS.md`.
