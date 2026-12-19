## ADDED Requirements

### Requirement: Basemap sections of the circles

Under `Basemaps` in `All layers`, the basemaps SHALL be in one section for each circle: «Topo maps», «Maps», «Satellite», in the order of the circles. The label of a section SHALL have the image of its circle. Dated imagery and custom basemaps SHALL be in the last section «Other». A choice in a section SHALL be the basemap that a click on its circle selects.

#### Scenario: Sections of the circles

- **WHEN** the user opens `All layers`
- **THEN** under `Basemaps` there are the sections «Topo maps», «Maps», «Satellite» and «Other»; «Maps» has Google Map, Yandex map, OpenStreetMap and Google Terrain; «Other» has «Satellite by date»

#### Scenario: A section choice is the map of its circle

- **WHEN** the user selects «Yandex map» in the section «Maps», clicks the topo map circle, then the map circle
- **THEN** the basemap is Yandex map, the address has `l=Y`
