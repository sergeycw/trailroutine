## MODIFIED Requirements

### Requirement: Actions with a saved route

A route of the list SHALL have a menu with `Rename`, the item of the link and `Delete from account`. The item of the link SHALL have the name and the action of the button on the page (`route-page`, «Share button»), and it SHALL load the saved route first. The link SHALL give a copy that later changes do not touch. The item SHALL NOT put the route on the map and SHALL NOT change the route in the account.

#### Scenario: Rename

- **WHEN** the user renames a route that is on the map
- **THEN** the list and the track have the new name, and the page has no text about unsaved changes

#### Scenario: Share a saved route

- **WHEN** the user presses `Copy link` of a route on a computer
- **THEN** the clipboard has the short link `/r/<key>`, and the route does not appear on the map

#### Scenario: A saved route does not load for sharing

- **WHEN** the user presses the item of the link of a route and there is no connection
- **THEN** a message says that the route is not loaded, and nothing is copied

#### Scenario: Delete a route

- **WHEN** the user presses `Delete from account`
- **THEN** the route leaves the list, the notice «Deleted from account» with `Undo` shows for 7 seconds, and the track on the map stays as an ordinary track

#### Scenario: Undo a deletion

- **WHEN** the user presses `Undo` in the notice
- **THEN** the route is in the list again, the track on the map is linked to it, and the service gets no deletion
