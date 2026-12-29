## ADDED Requirements

### Requirement: Download after an edit

The editor row SHALL have no download of the track. After the end of an edit, the app SHALL show the button `GPX` of the track, for a new track and for a track that existed before.

#### Scenario: Download after a new track

- **WHEN** the user draws a new track with two points and presses «Finish editing»
- **THEN** the editor row had no button of a download, and `GPX` of the track is visible

#### Scenario: Download after an edit

- **WHEN** the user edits a track that existed before, presses «Finish editing» and then `GPX`
- **THEN** the browser saves `<name of the track>.gpx`

## MODIFIED Requirements

### Requirement: Editor row on a narrow screen

On a screen narrower than 640 px, the editor row SHALL have two lines: the color, the track name with its numbers and the check mark; and under them the routing button with the activity name, Undo, Redo and «Discard track». The ruler SHALL have the length, the cross and the check mark, and under them Undo and Redo. A long activity name SHALL be cut before a button goes to a third line.

#### Scenario: Name and numbers on a phone

- **WHEN** the user edits a routed track «Omalo → Upper Omalo» with the activity Hiking in a window 390 px wide
- **THEN** the length, the ascent and the time are visible without a cut, and the tools stand in one line under them
