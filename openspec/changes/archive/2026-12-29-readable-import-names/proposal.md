# Proposal

## Why

A track from a file gets the whole file name, for example `2025-10-10_2625872891_National Park Sabaduri - komoot.gpx`. The useful part of the name is in the middle, and a narrow row or card cuts it. The owner decided on 2026-12-29: take the name inside the file first, and clean the file name only if there is no name inside.

## What Changes

- A track from a GPX, KML or KMZ file gets the name inside the file, if a person can recognize a route by it.
- Without such a name, the track gets the file name without the extension, the date and the id at the start, and ` - komoot` at the end.
- The same rules apply to files in a ZIP and to a direct link to a file in the search box.
- Messages about errors keep the real file name.

Not in this change: saved tracks, tracks from shared links and from `nktu` and `nktj` links, tracks from OSM, Sports Tracker and Tracedetrail, names inside GeoJSON and Ozi files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `track-files`: name of an imported track, name of a file from a link
- `map-search`: name of a track from a direct link to a file

## Impact

`web/src/tracks/`: new pure module `import-name.ts`, the GPX and KML parsers, `actions.ts`, `import-result.ts`. No stored data and no services change.
