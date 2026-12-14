## ADDED Requirements

### Requirement: Selected track

The app SHALL have at most one selected track. A click on a line of a track that is not in editing, and a click on a track name in the list, SHALL select the track. The map SHALL highlight the lines of the selected track. A click on the map past the track lines, the key Escape and the button «Close» of the track card SHALL clear the selection. A hidden track and a removed track SHALL NOT stay selected.

#### Scenario: Select a track on the map

- **WHEN** the list has the tracks A and B and the user clicks the line of B
- **THEN** the card of B shows, the line of B is highlighted, and no line is in editing

#### Scenario: Clear the selection

- **WHEN** a track is selected and the user clicks the map past the track lines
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

### Requirement: Loaded track is selected

A track that a link, a file or a search result adds SHALL become the selected track; of several added tracks, the first visible one. Tracks that the app restores from the last session SHALL NOT be selected.

#### Scenario: Track from a link

- **WHEN** the user opens a link with one track
- **THEN** the card of that track shows with its name and length

#### Scenario: Track from a file

- **WHEN** the user opens a file with a track
- **THEN** the card of that track shows

#### Scenario: Restored tracks

- **WHEN** the user comes back to the app that has saved tracks, with a plain address
- **THEN** the tracks are on the map and no card shows

### Requirement: Track card

The app SHALL show the card of the selected track under the top bar: the track name, the length, the ascent and the descent from the elevation API, the number of track points, and the actions «Edit», «Profile», «Share», «More» and «Delete». The card SHALL NOT show while a line is in editing or track points are added. Without elevation data the card SHALL show the length without the ascent. While a leg waits for the router, the length SHALL have the sign «≈».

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

The app SHALL tell the user where the tracks are stored: the text «Saved in this browser» in the track card, and in the footer of the track list when no card shows. The text SHALL show only while the autosave stores the tracks.

#### Scenario: Text in the card and in the list

- **WHEN** the autosave works and a track is selected
- **THEN** the card has the text «Saved in this browser» once on the screen; after the selection is cleared, the footer of the open track list has it

#### Scenario: Storage does not work

- **WHEN** the browser storage rejects the write of the tracks
- **THEN** the text «Saved in this browser» does not show
