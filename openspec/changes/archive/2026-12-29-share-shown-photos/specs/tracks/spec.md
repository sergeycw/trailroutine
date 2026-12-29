## MODIFIED Requirements

### Requirement: Saved in this browser

The app SHALL tell the user where the tracks are stored: the text «Only in this browser» in the footer of the track list. The track card SHALL NOT have this text. The text SHALL show only while the autosave stores the tracks. The text SHALL NOT show when each track of the list is saved in the account.

#### Scenario: Text in the list and not in the card

- **WHEN** the autosave works, a track is selected and the track list is open
- **THEN** the footer of the list has the text «Only in this browser», and the card does not have it

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Only in this browser» does not show
