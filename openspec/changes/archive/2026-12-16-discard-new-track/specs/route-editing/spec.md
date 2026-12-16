# route-editing Delta

## ADDED Requirements

### Requirement: Discard of a new track

During the first edit of a track from «New track», the editor row SHALL have the button «Discard track» next to «Finish editing». It SHALL end the edit and remove the full track with the notice «Track deleted» and its button «Undo». A track without a line SHALL go away without a notice. After the first edit ends, the row SHALL NOT have this button for the track.

#### Scenario: Discard and undo

- **WHEN** the user draws a new track of three points, presses «Discard track» and then «Undo» in the notice
- **THEN** after the first press the track is not in the list and not on the map, after the second it is in both

#### Scenario: Discard without a line

- **WHEN** the user presses «New track», puts one point and presses «Discard track»
- **THEN** the list has no new track, and no notice shows

#### Scenario: Edit of a finished track

- **WHEN** the user finished a new track and presses «Edit» in its card
- **THEN** the editor row has no button «Discard track»
