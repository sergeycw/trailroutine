## MODIFIED Requirements

### Requirement: Actions with a saved route

A route of the list SHALL have a menu with `Rename`, `Copy link` and `Delete from account`. `Copy link` SHALL give a link to a copy that later changes do not touch.

#### Scenario: Rename

- **WHEN** the user renames a route that is on the map
- **THEN** the list and the track have the new name, and the card has no text about unsaved changes

#### Scenario: Copy a link

- **WHEN** the user presses `Copy link` of a route
- **THEN** the clipboard has the short link `/r/<key>`, and the route does not appear on the map

#### Scenario: Delete a route

- **WHEN** the user presses `Delete from account`
- **THEN** the route leaves the list, the notice «Deleted from account» with `Undo` shows for 7 seconds, and the track on the map stays as an ordinary track

#### Scenario: Undo a deletion

- **WHEN** the user presses `Undo` in the notice
- **THEN** the route is in the list again, the track on the map is linked to it, and the service gets no deletion

