## MODIFIED Requirements

### Requirement: Short address of a route

The address `/r/<key>` SHALL open the app with the track of this key, the same as `#nktl=<key>`. The
address SHALL stay while the page of the route is open (capability `route-page`). When the track list has this route, its card SHALL show in the place of the page. An address `/r/…` without a correct key SHALL lead to the start page.

#### Scenario: Open a short link

- **WHEN** a person opens `/r/<key>` of a stored route that is not in the track list
- **THEN** the page of the route shows, and the address stays `/r/<key>`

#### Scenario: Short link on the old address

- **WHEN** a person opens `https://nakarte-routing.pages.dev/r/<key>`
- **THEN** the person lands on `trailroutine.com` with this route

#### Scenario: Malformed key

- **WHEN** a client requests `/r/abc`
- **THEN** the answer is a redirect to `/`

### Requirement: Card does not stop the link

The app SHALL start to draw the card when the dialog «Share route» opens (capability `route-page`), and SHALL send it only after a press of the main button and after the storage has the route, one time for each key. The copy of a link SHALL wait for the card not more than 6 seconds; the share sheet of the system SHALL NOT wait. A failure of the drawing or of the upload SHALL NOT show an error and SHALL NOT stop the copy.

#### Scenario: Card fails

- **WHEN** the storage refuses the card
- **THEN** the link is copied, and the toast is `Link copied`

#### Scenario: Slow drawing

- **WHEN** the map tiles do not come
- **THEN** the link is copied, and the picture has only the profile
