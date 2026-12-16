## ADDED Requirements

### Requirement: First visit card

On the first visit in a browser, the app SHALL show a small card under the top bar. The card SHALL tell how to make a route and how to open a track file. A press outside the card, a key press, a file drop, an opened file or the button `Close` SHALL remove the card. The card SHALL NOT show on later visits, and SHALL NOT show when the address contains tracks or when the browser blocks the storage.

#### Scenario: First visit card

- **WHEN** the user opens the app for the first time, without tracks in the address
- **THEN** under the top bar there is a card with the steps: find a place, press `+`, click on the map

#### Scenario: Any action closes the card

- **WHEN** the card is on the screen, and the user presses the map
- **THEN** the card goes away

#### Scenario: Second visit

- **WHEN** the user opens the app again in the same browser
- **THEN** there is no card

#### Scenario: First visit by a track link

- **WHEN** the user opens a link with a track for the first time
- **THEN** there is no first visit card, and the card of the track is on the screen

#### Scenario: Open a file from the card

- **WHEN** the user presses `open a file` in the card and selects a GPX file
- **THEN** the track of the file is on the map, and the first visit card goes away

### Requirement: Product name on the screen

The search capsule SHALL show the product name `trailroutine` to the left of the search field. On a screen narrower than 640 px, the capsule SHALL NOT show the name: the search field needs the space.

#### Scenario: Product name

- **WHEN** the user opens the app on a screen 1440 px wide
- **THEN** the search capsule shows `trailroutine` and the search field
