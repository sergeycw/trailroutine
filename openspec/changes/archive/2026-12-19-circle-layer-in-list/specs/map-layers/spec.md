## ADDED Requirements

### Requirement: The basemap of each circle in its section

In each section of a circle in `All layers`, the basemap that a click on the circle selects SHALL have its image as a small circle with the ring of the circles and its name in medium weight. When it is on the map, its image SHALL also have the outline of the marked circle. Only the basemap on the map SHALL have a marked radio button.

#### Scenario: The layer of each circle in its section

- **WHEN** the user selects «Yandex map» and «ESRI Satellite» in `All layers`, clicks the topo map circle and opens `All layers`
- **THEN** OpenFreeMap Outdoor, Yandex map and ESRI Satellite have the image with the ring; only OpenFreeMap Outdoor has the outline and the marked radio button
