## MODIFIED Requirements

### Requirement: Place of the route panel

On a wide window the panel SHALL stand on the left over the map. On a phone it SHALL be a sheet at the bottom with three
heights: the title, about half of the window, and almost the full window; a drag or a press of its handle SHALL change
the height. The map SHALL show the full route in the part that the panel does not cover. The attribution of the map SHALL
stay visible. On a wide window the scale and the attribution SHALL stay at the left edge of the map, below the panel.

#### Scenario: Route next to the panel

- **WHEN** a person opens a link to one track on a wide window
- **THEN** the full line is on the map to the right of the panel

#### Scenario: Sheet on a phone

- **WHEN** a person opens a link to one track on a phone
- **THEN** the sheet covers about half of the window with the line above it, and a press of the handle changes its height

#### Scenario: Scale and attribution under a tall panel

- **WHEN** the content of the panel is taller than a wide window
- **THEN** the panel ends above the scale and the attribution, and both are at the left edge of the map
