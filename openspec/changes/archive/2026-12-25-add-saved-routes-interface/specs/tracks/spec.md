## MODIFIED Requirements

### Requirement: Track card

The app SHALL show the card of the selected track under the top bar: the track name, the bookmark of the account, the length, the ascent and the descent, the number of track points, and the actions «Edit», «Profile», «Share», «More» and «Delete». The card SHALL NOT show while a line is in editing or track points are added. Without elevation data the card SHALL show the length without the ascent. While a leg waits for the router, the length SHALL have the sign «≈».

#### Scenario: Numbers of the card

- **WHEN** the selected track is 1 km long and climbs 90 m without a descent
- **THEN** the card shows `1.00 km · ↑ 90 m · ↓ 0 m`

#### Scenario: No elevation data

- **WHEN** the elevation service does not respond
- **THEN** the card shows the length only and no error

#### Scenario: Actions of the card

- **WHEN** the user opens «Share» of the card
- **THEN** the menu has «Save as GPX», «Save as KML» and «Copy link for track»; «Profile» opens the elevation profile of the track, and «Delete» removes the track with the notice «Track deleted»

#### Scenario: Card after the end of an edit

- **WHEN** the user draws a new track and presses «Finish editing»
- **THEN** the card of that track shows with its length

### Requirement: Saved in this browser

The app SHALL tell the user where the tracks are stored: the text «Only in this browser» in the track card, and in the footer of the track list when no card shows. The text SHALL show only while the autosave stores the tracks. The text SHALL NOT show in the card of a track that is saved in the account, and SHALL NOT show in the footer when each track of the list is saved in the account.

#### Scenario: Text in the card and in the list

- **WHEN** the autosave works and a track is selected
- **THEN** the card has the text «Only in this browser» once on the screen; after the selection is cleared, the footer of the open track list has it

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Only in this browser» does not show
