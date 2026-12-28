# Proposal

## Why

The "Share route" dialog often shows no photos for a route that has good photos near it. On the route Omalo → Dartlo (11.6 km) Wikimedia Commons has 10 good photos near the line, but they stand near three places. The search takes one photo per part of the line and finds two, so the dialog shows none. On a route of 60 km the search circles also leave gaps between them. The owner reported missing photos on 2026-12-28.

## What Changes

- When the parts of the line do not give eight photos, other good photos near the line take the free places.
- Two photos of one author from one spot count as one.
- The search covers the full length of a usual route without gaps.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tracks`: the choice of photos for a shared route.

## Impact

`web/src/shared-route/photo-search.ts`, its tests, the Wikimedia Commons stub of the e2e tests.
