## ADDED Requirements

### Requirement: Places on far zooms

The basemap OpenFreeMap Outdoor SHALL show huts and campsites from zoom 6 of the address, and shelters, drinking water and viewpoints from zoom 10.5, until its own icons start. Near places of one kind SHALL be one sign: the icon of the kind and the number of places. A click on a group SHALL zoom the map to the place where it opens, but not while a line is edited. Without the file of places, the map SHALL stay as it is, without a message.

#### Scenario: Near places are one sign

- **WHEN** the map shows a region with two huts side by side
- **THEN** there is one hut icon with the number 2, and there are no water and viewpoint icons

#### Scenario: More places when the map comes closer

- **WHEN** the user zooms in to a valley
- **THEN** the group becomes separate icons with names, and the drinking water shows

#### Scenario: Click on a group

- **WHEN** the user clicks the sign of a group
- **THEN** the map moves to it and zooms in until the group opens

#### Scenario: Click on a group while a line is drawn

- **WHEN** the user draws a line and clicks the sign of a group
- **THEN** the line gets a point there, and the zoom does not change

#### Scenario: Places not available

- **WHEN** the file of places does not load
- **THEN** the map shows the basemap without these icons, the basemap does not change, and there is no message
