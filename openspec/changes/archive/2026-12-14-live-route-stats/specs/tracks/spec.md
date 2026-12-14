## ADDED Requirements

### Requirement: Name of a new track

A track that «New track» makes SHALL get its name from the named places at its two ends: «A → B» for two different places, «A, length» for one place or a loop, and the date with the length when no place is near. The places SHALL come from the vector tiles that the map has loaded, without a network request. The name SHALL follow the line until the user gives the track a name. The ruler SHALL keep the name «Ruler».

#### Scenario: Two places

- **WHEN** the user draws a new track from the village Omalo to the village Dochu
- **THEN** the track has the name «Omalo → Dochu»

#### Scenario: One place

- **WHEN** a new track starts in Omalo and ends far from a named place
- **THEN** the track name is «Omalo» with the track length

#### Scenario: No places

- **WHEN** the map has no named place near the ends of a new track
- **THEN** the track name is the date with the track length, as «Dec 14, 8.42 km»

#### Scenario: Name follows the line

- **WHEN** a new track has the name «Omalo → Dochu» and the user adds a point in the village Shenako
- **THEN** the track has the name «Omalo → Shenako»

#### Scenario: The user gave a name

- **WHEN** the user names a new track «Kazbek» and adds a point
- **THEN** the track keeps the name «Kazbek»

#### Scenario: Ruler

- **WHEN** the user measures a distance with the ruler
- **THEN** the track has the name «Ruler»

#### Scenario: Places of the map

- **WHEN** the vector basemap has loaded the tiles with a village at the first point of a new track
- **THEN** the track name starts with the name of that village

### Requirement: Source of the card numbers

For a track whose every leg has the numbers of the router, the ascent and the descent of the track card SHALL come from the router, with the travel time and the activity, and the card SHALL NOT send a request to the elevation API. For another track they SHALL come from the elevation API. While the elevation profile of the full track is open, the card and the editor row SHALL show the ascent of the profile.

#### Scenario: Numbers of a routed track

- **WHEN** each leg of the selected track is routed as Hiking, with 600 m of ascent, 431 m of descent and 12104 s of time in total
- **THEN** the card shows `↑ 600 m · ↓ 431 m · ~3 h 20 min · Hiking` after the length, and the app sends no request to the elevation API

#### Scenario: Track with a straight leg

- **WHEN** one leg of the selected track is straight
- **THEN** the card shows the ascent and the descent of the elevation API, without a time

#### Scenario: Open profile

- **WHEN** the user opens the elevation profile of a routed track
- **THEN** the card shows the ascent and the descent of the profile, and the time of the router

## MODIFIED Requirements

### Requirement: Track card

The app SHALL show the card of the selected track under the top bar: the track name, the length, the ascent and the descent, the number of track points, and the actions «Edit», «Profile», «Share», «More» and «Delete». The card SHALL NOT show while a line is in editing or track points are added. Without elevation data the card SHALL show the length without the ascent. While a leg waits for the router, the length SHALL have the sign «≈».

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
