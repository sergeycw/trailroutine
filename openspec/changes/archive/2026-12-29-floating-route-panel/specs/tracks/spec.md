## ADDED Requirements

### Requirement: Distance scale of the elevation profile

The elevation profile SHALL show a scale of distance under the graph, on the page of a route and in the panel at the bottom. The labels SHALL be round numbers of kilometers at one step, and SHALL NOT overlap. The last label SHALL have the unit. The scale SHALL follow the zoom and the scroll of the graph.

#### Scenario: Distance scale

- **WHEN** the profile of a track of 2 km opens
- **THEN** the labels under the graph go up by one round step from the left to the right, and only the last one has `km`
