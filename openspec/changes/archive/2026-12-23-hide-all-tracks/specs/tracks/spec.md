## ADDED Requirements

### Requirement: Hide and show all tracks

The header of the track list SHALL have an eye button. While at least one track of the list is visible, the button SHALL have the name `Hide all tracks` and SHALL hide all tracks of the list. While all tracks are hidden, the button SHALL show a crossed eye, SHALL have the name `Show all tracks` and SHALL show all tracks of the list. An empty list SHALL NOT have the button.

#### Scenario: Hide all tracks

- **WHEN** the list has a visible track and a hidden track, and the user presses `Hide all tracks`
- **THEN** all checkboxes are clear, the map shows no track line, and the button has the name `Show all tracks`

#### Scenario: No tracks

- **WHEN** the list is empty
- **THEN** the header of the list has no eye button

#### Scenario: Show all tracks

- **WHEN** all tracks are hidden and the user presses `Show all tracks`
- **THEN** all checkboxes are checked and the map shows each track
