## ADDED Requirements

### Requirement: Route numbers in the editor row

While each leg of the edited track is routed and has the numbers of the router, the editor row SHALL show the sum of the ascents and the sum of the travel times after the track length. The time SHALL be an estimate with the sign «~», rounded to 5 minutes under an hour and to 10 minutes from an hour. A track with a straight leg, a failed leg or a leg in calculation SHALL show the length only.

#### Scenario: All legs are routed

- **WHEN** the two legs of the edited track are routed with 356 m and 244 m of ascent and 8504 s and 3600 s of time
- **THEN** the editor row shows `↑ 600 m` and `~3 h 20 min` after the length

#### Scenario: A straight leg

- **WHEN** the user adds a point with the routing «Off» to a routed track
- **THEN** the editor row shows the length without the ascent and the time

#### Scenario: A leg in calculation

- **WHEN** a leg of the edited track waits for the router
- **THEN** the editor row shows the length without the ascent and the time

### Requirement: Route numbers in the markup

The numbers of a routed leg SHALL stay in the route markup: they SHALL survive a page reload and the link «Copy link». A link of a track without route numbers SHALL be the same string as before. An operation that splits or reverses a routed leg without a new request SHALL remove the numbers of that leg.

#### Scenario: Numbers after a reload

- **WHEN** a routed track with numbers is saved and the page reloads
- **THEN** the track card shows the same ascent, descent and time

#### Scenario: Numbers in a link

- **WHEN** a routed track with numbers is opened by its link «Copy link»
- **THEN** the track card shows the same ascent, descent and time

#### Scenario: Link without numbers

- **WHEN** no routed leg of a track has numbers
- **THEN** the track string has no field for them

#### Scenario: Reverse drops the numbers

- **WHEN** the user reverses a routed track with numbers
- **THEN** the track has no route numbers, and its card takes the ascent and the descent from the elevation API
