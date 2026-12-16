# Design

## Context

`default-view-omalo` set the initial view in `web/src/config.ts`.

## Decisions

- **The initial view is Borovichi [владелец].**
- **The coordinates are the point of the town in OpenStreetMap [агент].** Nominatim gave 58.3890090, 33.9068275 on 2026-12-16.
- **The zoom stays `m=13` [агент].** At this latitude a window of 1280 px shows about 13 km: the full town and the places around it.

## Risks

- None. The router tile `E30_N55` and the elevation data for the town are in production (checked on 2026-12-16).
