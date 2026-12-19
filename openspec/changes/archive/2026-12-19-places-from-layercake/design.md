# Design

## Context

`scripts/places/build.mjs` asked QLever for each tag (archive `places-from-far`). QLever answers `403` to the GitHub runner. The backlog named Layercake as the candidate.

## Measurements

Counts on 2026-12-19 against the minimums of `KINDS` (about 80 % of the QLever counts of 2026-12-16):

| Kind | Source | Places | Minimum |
|---|---|---|---|
| hut | Layercake | 31 266 | 25 000 |
| campsite | Layercake | 159 278 | 127 000 |
| water | Layercake | 372 731 | 298 000 |
| viewpoint | Layercake | 267 094 | 213 000 |
| shelter | Overpass | 58 537 | 45 000 |

The Layercake query for the four kinds takes about 15 s. The Overpass query took 4 to 10 minutes. The whole build on the Mac took 14 minutes, and the file is 85.8 MB, as before.

## Decisions

- **Layercake for the kinds with a column.** [агент] The layer `pois` has the columns `tourism` and `amenity`, and DuckDB reads only these columns and the geometry over Range. The extract is published for this use, so the build does not go around a refusal.
- **Overpass for the shelters.** [агент] The layer `pois` has `amenity=shelter` (698 000 objects, mostly bus stops), but not `shelter_type`. One Overpass query a month, with a User-Agent that names the application, is inside the usage policy of overpass-api.de. The query asks for `shelter_type` only, as the QLever query did.
- **A polygon becomes its centroid.** [агент] As `geof:centroid` of the QLever query.
- **No `int_name`.** [агент] Layercake has `name` and `names` (`name:<language>`), but not `int_name`. The Latin name comes from `name:en`, or from the name itself if it is in Latin script. The shelters from Overpass keep `int_name`.
- **The check of the runner is the first scheduled or manual run.** [агент] A refusal of Layercake or Overpass stops the build as before, and the old file stays in the bucket.

## Risks

- Overpass can refuse or be overloaded on the day of the run: the build stops, and the old file stays until the next month or a manual run.
- Layercake is weekly: a new hut comes into the file with a delay of up to five weeks.
