## MODIFIED Requirements

### Requirement: Name field at the point

A new track point and Rename SHALL open a name field at the point on the map, without a dialog. A click on a preset (Water, Camp, Pass or Hut) SHALL save this name. Enter, the check button and a click outside SHALL save the typed name, Escape SHALL keep the previous name. The field SHALL follow the point when the map moves. The screen keyboard SHALL NOT cover the field. While the user adds points, a click on the map SHALL save the name and put the next point; in other modes it SHALL only close the field.

#### Scenario: Preset

- **WHEN** the user adds a point and clicks the preset Water
- **THEN** the point has the name `Water`, and the field is closed

#### Scenario: Next point without a confirmation

- **WHEN** the user adds points, types `Camp` and clicks the map at another place
- **THEN** the first point has the name `Camp`, and the field is open at the second point

#### Scenario: Escape in the field

- **WHEN** the user types a name for the point `001` and presses Escape
- **THEN** the point keeps the name `001`, and the field is closed

#### Scenario: Click outside during an edit

- **WHEN** a line is in edit without drawing, the name field is open, and the user clicks the empty map
- **THEN** the name is saved, the field is closed, and the edit continues

#### Scenario: Screen keyboard

- **WHEN** the name field is open at a point at the bottom of the map, and the screen keyboard opens
- **THEN** the field is above the keyboard
