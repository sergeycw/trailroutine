## ADDED Requirements

### Requirement: Link after the storage

The link SHALL get out only after the storage has the route. A failure of the storage SHALL show `Error making link: …`. When the share sheet fails, the button SHALL copy the link. When the clipboard is not available, a dialog SHALL show the link.

#### Scenario: Storage error on Share

- **WHEN** the storage does not work and the user presses the button of the link
- **THEN** `Error making link: …` shows, and nothing is copied

## MODIFIED Requirements

### Requirement: Actions of the page

The page of an own route SHALL have the buttons `Edit`, `GPX`, the button of the link, the bookmark of the account and the menu `More`. The page of a received route SHALL have the bookmark `Save` in the place of `Edit`, and its menu SHALL have `Edit a copy`, which starts the edit of the line. After an edit, a change of the name or a save in the account, the route SHALL be an own route. `Delete` SHALL be the last item of the menu; it SHALL remove the track, open the map and show «Undo».

#### Scenario: Received route

- **WHEN** a person opens a link to one route
- **THEN** the page has `Save` and no `Edit`, and the description has no field

#### Scenario: Edit a copy

- **WHEN** the person selects `Edit a copy` and moves a point of the line
- **THEN** the page after «Finish editing» has `Edit` and a new address, and the first link opens the first line

#### Scenario: Delete from the page

- **WHEN** the user selects `Delete` on the page and then presses «Undo»
- **THEN** the map shows without the page, and the track is on the map again

### Requirement: Upload of the route

The app SHALL store the route when its page opens and after a change of the route, without a press of the button of the link. The app SHALL NOT store the same state again. While the storage does not have the route, the page SHALL say «The link does not work yet» with `Try again`. Without a connection the upload SHALL start when the connection returns. A route larger than the limit of the storage SHALL show «The route is too big for a link».

#### Scenario: Upload on open

- **WHEN** the user opens the page of a track, and the storage answers `200`
- **THEN** the storage has the route, and the page shows no message about the link

#### Scenario: Page opened again

- **WHEN** the user opens the page of the same track again, also after a page reload
- **THEN** the app sends no second upload

#### Scenario: Storage does not answer

- **WHEN** the storage answers with an error, and the user presses `Try again` after the storage works
- **THEN** the page shows «The link does not work yet», and after the press the message goes away

#### Scenario: Connection returns

- **WHEN** the page opens without a connection and the connection returns
- **THEN** the app stores the route without a press

#### Scenario: Route is too big

- **WHEN** the storage answers `413`
- **THEN** the page shows «The route is too big for a link» without `Try again`

### Requirement: Share button

The button of the link SHALL be the only way to send the link of one route on the map. When the primary pointer is a finger and the browser has a share sheet, its name SHALL be «Share», and it SHALL open the sheet. Otherwise its name SHALL be «Copy link», and one press SHALL copy the address of the page and show «Link copied».

#### Scenario: Copy the link

- **WHEN** the user presses «Copy link» on a computer
- **THEN** the clipboard has `<origin>/r/<key>`, the notice «Link copied» shows, and no share sheet opens

#### Scenario: Share sheet

- **WHEN** the browser of a phone has a share sheet and the user presses «Share»
- **THEN** the sheet opens with the name of the route and `<origin>/r/<key>`, and a closed sheet shows no error
