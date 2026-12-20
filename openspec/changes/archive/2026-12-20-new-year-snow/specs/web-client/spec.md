## ADDED Requirements

### Requirement: New Year snow

From December 20 to January 7, in the local time of the user, snow SHALL fall over the map for 6 s after the map loads, then fade out in 3 s. The snow SHALL be above the map and under the buttons and panels, and SHALL NOT take a click, a drag or a touch. With the system setting to reduce motion, or out of these dates, there SHALL be no snow.

#### Scenario: Snow after the load

- **WHEN** the user opens the app on December 24
- **THEN** snow falls over the map; a click on `All layers` during the snow opens the list; 9 s after the load the snow is gone

#### Scenario: No snow out of the season

- **WHEN** the user opens the app on January 8
- **THEN** there is no snow

#### Scenario: No snow with reduced motion

- **WHEN** the system setting to reduce motion is on, and the user opens the app on December 24
- **THEN** there is no snow
