# Proposal

## Why

The "Share route" dialog offers every photo of Wikimedia Commons that has a free licence and stands near the line. It does not look at the subject. On one route of the owner four of eight photos had nothing to do with the walk: museum items, people at a road, a sign. The author must find and remove them, or the page of the route looks random. The owner approved a strict choice on 2026-12-28.

## What Changes

- Only photos of a landscape, a trail, nature or a landmark pass. The app reads the subject from the name of the file and from its categories on Commons.
- The limit for the distance from the line is 200 m, not 300 m.
- Very narrow panoramas and near duplicates do not pass.
- The dialog shows one or two good photos. Before, it showed photos only when there were three or more.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: a new requirement for the relevance of the photos; the distance and the minimum number in the choice of photos.

## Impact

`web/src/shared-route/photo-search.ts` (its interface stays the same), the new `photo-subject.ts`, their tests and a fixture with real answers of Commons. Photos in old links and in saved tracks do not change.
