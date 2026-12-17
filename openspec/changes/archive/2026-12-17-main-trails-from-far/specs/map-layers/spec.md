## ADDED Requirements

### Requirement: Main trails on far zooms

From zoom 9 of the address to the zoom where the basemap shows all trails, OpenFreeMap Outdoor SHALL show the main trails as solid lines in the color of the trails: the trails that are long on the screen, and the trails of marked hiking routes. The farther the zoom, the longer a trail SHALL be to show. Without the file of trails, the map SHALL stay without them and without a message.

#### Scenario: Only long trails from far

- **WHEN** the map shows a region with a long trail and a short one
- **THEN** there is only the long trail

#### Scenario: More trails when the map comes closer

- **WHEN** the user zooms in to a valley
- **THEN** the short trail also shows

#### Scenario: All trails near

- **WHEN** the zoom of the address is 15 or more
- **THEN** the map has all trails of the basemap tiles with their dashed line, and the lines of the file are not there

#### Scenario: Trails not available

- **WHEN** the file of trails does not load
- **THEN** the map shows the basemap without the main trails, the basemap does not change, and there is no message

## MODIFIED Requirements

### Requirement: Quiet details of OpenFreeMap Outdoor

OpenFreeMap Outdoor SHALL show small objects only on the detailed zooms: peaks without a name, the parts of a town and the footways of a town from zoom 15 of the address. Outlines of parks SHALL NOT be on the map.

#### Scenario: Peak without a name

- **WHEN** a ridge has peaks without a name
- **THEN** they have no label at zoom 14 of the address, and at zoom 15 the label is the mark and the elevation

#### Scenario: Footways of a town

- **WHEN** a town has footways and steps, and a long trail goes from the town to the mountains
- **THEN** at zoom 14 of the address the map has the trail without the footways, and at zoom 15 it has them all
