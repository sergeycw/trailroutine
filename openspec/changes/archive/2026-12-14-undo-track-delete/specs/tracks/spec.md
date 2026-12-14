## ADDED Requirements

### Requirement: Undo of a track removal

A removal of tracks from the track menu («Delete») or from the list menu («Delete all tracks», «Delete hidden tracks») SHALL show a notice with the button «Undo» for 7 s: «Track deleted» for one track, «N tracks deleted» for more. «Undo» SHALL put the removed tracks back at their places in the list, as they were, and SHALL close the notice. A leg that waited for the router SHALL be unrouted after «Undo». When no track is removed, the app SHALL NOT show the notice.

#### Scenario: Undo of one track

- **WHEN** the list has the tracks A and B, the user selects «Delete» in the menu of A and then presses «Undo» in the notice «Track deleted»
- **THEN** A is the first track of the list again and its line is on the map, the notice is closed

#### Scenario: Undo of all tracks

- **WHEN** the list has three tracks, the user selects «Delete all tracks» and then presses «Undo» in the notice «3 tracks deleted»
- **THEN** the list has the three tracks in the same order

#### Scenario: Undo of hidden tracks

- **WHEN** the first and the third of three tracks are hidden, the user selects «Delete hidden tracks» and then presses «Undo»
- **THEN** the list has the three tracks in the same order, the first and the third are hidden

#### Scenario: Undo after the list changed

- **WHEN** the user removed the last track and then the first track, a new track came to the list, and the user presses «Undo» of the first notice and then of the second notice
- **THEN** the track of the first notice is at the end of the list, the track of the second notice is at the start; a second press of the same «Undo» adds nothing

#### Scenario: Nothing to delete

- **WHEN** the list is empty and the user selects «Delete all tracks»
- **THEN** no notice shows

### Requirement: Removal items of the menus

«Delete» SHALL be the last item of the track menu, apart from the other items and in the destructive color. «Delete hidden tracks» and «Delete all tracks» of the list menu SHALL be in the destructive color.

#### Scenario: Delete is the last item

- **WHEN** the user opens the menu of a track
- **THEN** «Delete» is the last item, in the destructive color
