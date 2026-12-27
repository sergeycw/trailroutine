# Design

## Context

The first search (archive `add-route-photos`) sent up to eight requests with a circle of 1.5 km. Each request returned the files with their details. The line had eight parts, and each part gave one photo.

Measured on Omalo → Dartlo with the first search: 42 files in the answers, 30 farther than 300 m from the line, 1 too small, 1 portrait, 10 good. The good files stood in three parts, and the strip had two photos. The limit is three, so the dialog had no photos.

## Decisions

**Two steps: places first, details later.** `list=geosearch` gives up to 500 files in a circle of 10 km, with the place of each file. The app drops the files that are far from the line and asks for the details of the others only, 50 files at most in one request. One request with details for a circle of 10 km is not possible: Commons gives details for 50 files at most.

**The next circle is in the middle of the longest part of the line without an answer.** Commons sorts the files by distance. When an answer is full (500 files), it covers only the distance to its last file. The search continues until the line has no gaps, or until 8 circles or 30 s.

**One photo per part, then the free places.** The strip still shows the full route first. Free places go to the photo that is farthest from the chosen ones.

**A series is one photo.** Two photos of one author that are less than 100 m apart usually show the same view.

## Measurements

Real Commons, 2026-12-28:

| Route | Photos | Requests | Time |
| --- | --- | --- | --- |
| Omalo → Dartlo, 11.6 km | 6 (2 before) | 2 | 2.6 s |
| loop near Kumisi, 60 km | 8 | 13 | 30 s, the first three after 2.6 s |
| Kazbegi | 8 | 6 | 11 s |

## Risks / Trade-offs

- A long route near a city uses the full 30 s. The strip grows during the search, and "Copy link" does not wait for it.
- Commons answers `429` to fast requests. The search has a pause between requests and two retries.
- A very long route (1000 km) has gaps: 8 circles do not cover it.
- A link that was made before has no photos. The author must share the route again.
