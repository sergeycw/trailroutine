# account-interface Specification Delta

## MODIFIED Requirements

### Requirement: Actions with a saved route

A route of the list SHALL have a menu with `Rename`, `Share route…` and `Delete from account`. `Share route…` SHALL load the saved route and open the same dialog as for a track of the map. The link SHALL carry the description and the photos of the dialog and SHALL give a copy that later changes do not touch. The item SHALL NOT put the route on the map and SHALL NOT change the route in the account.

#### Scenario: Rename

- **WHEN** the user renames a route that is on the map
- **THEN** the list and the track have the new name, and the card has no text about unsaved changes

#### Scenario: Share a saved route

- **WHEN** the user presses `Share route…` of a route
- **THEN** the dialog opens and searches for photos, and nothing is copied until `Copy link` of the dialog; after it the clipboard has the short link `/r/<key>`, and the route does not appear on the map

#### Scenario: A saved route does not load for sharing

- **WHEN** the user presses `Share route…` of a route and there is no connection
- **THEN** a message says that the route is not loaded, and the dialog does not open

#### Scenario: Delete a route

- **WHEN** the user presses `Delete from account`
- **THEN** the route leaves the list, the notice «Deleted from account» with `Undo` shows for 7 seconds, and the track on the map stays as an ordinary track

#### Scenario: Undo a deletion

- **WHEN** the user presses `Undo` in the notice
- **THEN** the route is in the list again, the track on the map is linked to it, and the service gets no deletion
