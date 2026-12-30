## MODIFIED Requirements

### Requirement: List of the saved routes

The `Tracks` panel SHALL show the tracks under the label «On the map» and the row «Saved in your account» under them. The row SHALL open the list of the saved routes, the last saved first, with a small picture of the line, the name, the length and the ascent. The list SHALL close as the track list (capability `tracks`). Before a sign-in the row SHALL offer a sign-in and explain its use.

#### Scenario: Row before a sign-in

- **WHEN** a person who is not signed in opens `Tracks` and presses `Sign in`
- **THEN** the sign-in window opens; after the sign-in the `Tracks` panel is open, and nothing is saved

#### Scenario: Open a route

- **WHEN** the user presses a route of the list
- **THEN** the track is on the map, selected and in view, with a filled bookmark

#### Scenario: Open a route that is on the map

- **WHEN** the route is on the map with unsaved changes, and the user presses it in the list
- **THEN** the app selects the track of the map and keeps the changes

#### Scenario: Empty list

- **WHEN** the account has no routes
- **THEN** the list shows «Saved routes appear here»

#### Scenario: List does not load

- **WHEN** the list does not load
- **THEN** the list shows «No connection» and `Try again`, which loads it
