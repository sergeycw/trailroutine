# places-data Specification

## Purpose
The file with huts, campsites, shelters, drinking water and viewpoints of the whole world for the far zooms of the default basemap, built from OpenStreetMap without manual work.

## Requirements

### Requirement: Places from OpenStreetMap

The build SHALL take from OpenStreetMap alpine and wilderness huts, campsites, drinking water, viewpoints and the shelters where a hiker can wait or sleep. A place SHALL have its local name and its Latin name, if OpenStreetMap has them. An object SHALL be in the file once.

#### Scenario: Names of a place

- **WHEN** a hut has the name «ბეთლემი» and the English name «Bethlemi Hut»
- **THEN** the file has both names, and the Latin one is «Bethlemi Hut»

#### Scenario: Too few places

- **WHEN** the service gives much fewer places of a kind than OpenStreetMap has
- **THEN** the build stops with an error, and the file in the bucket does not change

### Requirement: Groups in the tiles

The file SHALL have vector tiles with near places of one kind already in one point. A group SHALL have the number of its places and the zoom where it opens. Huts and campsites SHALL be in the tiles from zoom 5, the other kinds from zoom 9, all of them up to zoom 13. Names SHALL be in the tiles from zoom 10.

#### Scenario: Two huts side by side

- **WHEN** two huts are closer than 60 px at a zoom
- **THEN** the tile of this zoom has one point of the kind «hut» with the number 2, and the tile of the zoom where they are apart has two points

### Requirement: Monthly build

The file SHALL be built in GitHub Actions once a month and manually, only in the repository `sergeycw/trailroutine`, and written to the bucket `nakarte-tiles` as `places.pmtiles`. A local run SHALL NOT write to Cloudflare without `R2_MODE=remote`.

#### Scenario: Manual run

- **WHEN** the workflow «places tiles» is started manually
- **THEN** the bucket has the new file under the same key
