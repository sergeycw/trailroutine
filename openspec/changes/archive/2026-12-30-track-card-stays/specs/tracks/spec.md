## MODIFIED Requirements

### Requirement: Selected track

The app SHALL have at most one selected track. A click on a line of a track that is not in editing, and a click on a track name in the list, SHALL select the track and show its card («Track card»); it SHALL NOT open the page of the route. The map SHALL highlight the lines of the selected track. The key Escape and the button «Close» of the card SHALL clear the selection. A click on the map past the track lines SHALL NOT clear it. A hidden track and a removed track SHALL NOT stay selected.

#### Scenario: Select a track on the map

- **WHEN** the list has the tracks A and B and the user clicks the line of B
- **THEN** the card of B shows, the line of B is highlighted, and no line is in editing

#### Scenario: Click past the lines

- **WHEN** a track is selected and the user clicks the map past the track lines
- **THEN** the card of the track shows and its line is highlighted

#### Scenario: Clear the selection

- **WHEN** a track is selected and the user presses the button «Close» of the card
- **THEN** no card shows and no line is highlighted

#### Scenario: Escape clears the selection

- **WHEN** a track is selected, no line is in editing and the user presses Escape
- **THEN** no card shows

#### Scenario: Select from the list

- **WHEN** the user clicks the name of a track in the list
- **THEN** the card of that track shows and the map shows the track

#### Scenario: Hidden track

- **WHEN** the user clears the visibility box of the selected track
- **THEN** no card shows

