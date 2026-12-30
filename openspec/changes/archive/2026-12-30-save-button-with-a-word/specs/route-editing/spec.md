## MODIFIED Requirements

### Requirement: Route numbers in the markup

The numbers of a routed leg SHALL stay in the route markup: they SHALL survive a page reload and the link of the route. A link of a track without route numbers SHALL be the same string as before. An operation that splits or reverses a routed leg without a new request SHALL remove the numbers of that leg.

#### Scenario: Numbers after a reload

- **WHEN** a routed track with numbers is saved and the page reloads
- **THEN** the card of the track shows the same ascent and descent, without a request to the elevation API

#### Scenario: Numbers in a link

- **WHEN** a routed track with numbers is opened by its link
- **THEN** the page of the route shows the same time, and after `Add to tracks` the card shows the same ascent and descent

#### Scenario: Link without numbers

- **WHEN** no routed leg of a track has numbers
- **THEN** the track string has no field for them

#### Scenario: Reverse drops the numbers

- **WHEN** the user reverses a routed track with numbers
- **THEN** the track has no route numbers, and its card takes the ascent and the descent from the elevation API
