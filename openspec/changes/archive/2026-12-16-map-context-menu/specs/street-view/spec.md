## ADDED Requirements

### Requirement: Panorama from the map menu

«Street View here» in the map menu SHALL turn on the Street View mode and search for the nearest panorama in 24 screen pixels, but not less than 50 m. If no panorama is there, the app SHALL show the notice `No Street View here`, and the mode SHALL stay on with its coverage.

#### Scenario: Panorama at the place

- **WHEN** the mode is off, and the user selects Street View here next to a road with coverage
- **THEN** the mode is on and the panorama panel is open

#### Scenario: No panorama at the place

- **WHEN** the user selects Street View here far from the coverage
- **THEN** the notice `No Street View here` shows, the coverage is on the map, and the panel is not open
