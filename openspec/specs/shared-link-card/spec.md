# shared-link-card Specification

## Purpose
The short address of a shared route and its preview card in messengers: what the address answers, what the card shows and how the author's browser makes the picture.

## Requirements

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

### Requirement: Preview tags of a link

The answer to `/r/<key>` SHALL have the Open Graph tags of this route: the name, a line with the length, the ascent and
the start of the description, the picture 1200×630 and the address. The texts of the author SHALL be escaped. The answer
SHALL forbid the index of search engines. A route without a card SHALL have the tags of the site.

#### Scenario: Route with a card

- **WHEN** a messenger requests `/r/<key>` of a route with a card and a picture
- **THEN** `og:title` is the name, `og:description` is the text, `og:image` is `https://trailroutine.com/r/<key>.jpg`

#### Scenario: Card without a picture

- **WHEN** the card has only texts
- **THEN** the tags have the name and the text, and the picture of the site

#### Scenario: Route without a card

- **WHEN** the storage has no card of the key
- **THEN** the answer is the page of the app with the tags of the site

#### Scenario: HTML in the name

- **WHEN** the name is `"><script>alert(1)</script>`
- **THEN** the page has this text only as the value of a tag, and no new element

#### Scenario: Picture of a card

- **WHEN** a client requests `/r/<key>.jpg`
- **THEN** the answer is `image/jpeg` with a long cache, or `404` if there is no picture

### Requirement: Preview tags of the site

The start page SHALL have Open Graph tags with the name of the product, one sentence about it and a common picture.

#### Scenario: Link to the site

- **WHEN** a messenger requests `/`
- **THEN** the HTML has `og:title`, `og:description` and an absolute `og:image`

### Requirement: Picture of a route

The browser of the author SHALL draw the picture: the OpenFreeMap Outdoor map with the full line of the route in its
colour, the elevation profile below, the attribution of the map data. The basemap on the screen of the author SHALL NOT
change the picture. Without elevations the map SHALL take the full picture. The picture SHALL be a JPEG 1200×630 below
400 KB.

#### Scenario: Route with elevations

- **WHEN** the author copies a link to a route
- **THEN** the storage gets a JPEG 1200×630 with the map and the profile

#### Scenario: Elevations are not available

- **WHEN** the elevation service does not answer
- **THEN** the picture has only the map, and the text has the length without the ascent

### Requirement: Card does not stop the link

The app SHALL start to draw the card when the dialog «Share route» opens (capability `route-page`), and SHALL send it only after a press of the main button and after the storage has the route, one time for each key. The copy of a link SHALL wait for the card not more than 6 seconds; the share sheet of the system SHALL NOT wait. A failure of the drawing or of the upload SHALL NOT show an error and SHALL NOT stop the copy.

#### Scenario: Card fails

- **WHEN** the storage refuses the card
- **THEN** the link is copied, and the toast is `Link copied`

#### Scenario: Slow drawing

- **WHEN** the map tiles do not come
- **THEN** the link is copied, and the picture has only the profile
