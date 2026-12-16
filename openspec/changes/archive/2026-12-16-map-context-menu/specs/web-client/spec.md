## ADDED Requirements

### Requirement: Menu of the empty map

A right click on the empty map, and a long press on a touch screen, SHALL open a menu at this place: Route from here, Add point here, Measure from here, Street View here, Copy coordinates. While a line is in edit, the menu SHALL NOT have Route from here and Measure from here, and the drawing SHALL continue. With the ruler the menu SHALL NOT have Add point here. While the user selects a place for Join, Shortcut or a track point, the menu SHALL NOT open.

#### Scenario: Menu items

- **WHEN** no line is in edit, and the user right-clicks the empty map
- **THEN** the menu has Route from here, Add point here, Measure from here, Street View here and Copy coordinates

#### Scenario: Route from here

- **WHEN** the user selects Route from here and then clicks the map at another place
- **THEN** a new track goes from the place of the menu to the place of the click

#### Scenario: Measure from here

- **WHEN** the user selects Measure from here and then clicks the map at another place
- **THEN** the row of the ruler shows the distance from the place of the menu

#### Scenario: Copy the coordinates of a place

- **WHEN** the user selects Copy coordinates at 41.6912345, 44.7812345
- **THEN** the clipboard has `41.69123 44.78123`

#### Scenario: Menu during the drawing

- **WHEN** the user draws a line and right-clicks the empty map
- **THEN** the menu has Add point here, Street View here and Copy coordinates, and after it closes the next click adds a waypoint

#### Scenario: Long press on the empty map

- **WHEN** the user holds a finger on the empty map and does not move it
- **THEN** the menu opens and stays open after the finger goes up
