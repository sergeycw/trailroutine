# trails-data Specification

## Purpose
The file with the main trails of the whole world for the far zooms of the default basemap, built from OpenStreetMap without manual work.

## Requirements

### Requirement: Whole trails

The build SHALL join the ways of OpenStreetMap into whole trails and use the length of the whole trail, not of one way. At a fork, the straightest continuation SHALL be the same trail, and the ways of marked hiking routes SHALL go together first. A track between two trails SHALL be a part of the trail when most of the trail is not a track. Pavements and crossings SHALL NOT be trails; other footways and steps SHALL be trails only in a hiking route.

#### Scenario: A trail cut into ways

- **WHEN** a trail is three ways one after another
- **THEN** each way has the length of all three

#### Scenario: A fork

- **WHEN** one way of a fork goes straight on, and another one turns
- **THEN** the straight one is the same trail, and the other one is a trail of its own

#### Scenario: A marked route at a fork

- **WHEN** a marked route turns a little at a fork, and an unmarked trail goes straight on
- **THEN** the trail goes on along the marked route

#### Scenario: A track between two trails

- **WHEN** a short track joins two trails
- **THEN** the three ways are one trail, and the file has the track too

### Requirement: Ways of marked routes

The build SHALL find the ways of the hiking and foot routes of the world in the relations of OpenStreetMap.

#### Scenario: Ways of hiking routes

- **WHEN** the data have a hiking route, a foot route and a bus route
- **THEN** the build takes the ways of the first two

### Requirement: Length by zoom

A trail SHALL be in the tiles from the zoom where it is at least 55 px long on the screen, and a trail of a marked route from a third of that. The tiles SHALL be for zooms 8–13 of MapLibre.

#### Scenario: Longer trails from far

- **WHEN** two trails on the equator are 17 km and 0.54 km long
- **THEN** the first one is in the tiles from zoom 8, and the second one only at zoom 13

### Requirement: Monthly build

The file SHALL be built in GitHub Actions once a month and manually, only in the repository `sergeycw/trailroutine`, and written to the bucket `nakarte-tiles` as `trails.pmtiles`. The build SHALL stop before the upload when a source has much fewer ways than usual. A local run SHALL NOT write to Cloudflare without `R2_MODE=remote`.

#### Scenario: Manual run

- **WHEN** the workflow «trails tiles» is started manually
- **THEN** the bucket has the new file under the same key

#### Scenario: Too few ways

- **WHEN** a source gives much fewer ways than OpenStreetMap has
- **THEN** the build stops with an error, and the file in the bucket does not change
