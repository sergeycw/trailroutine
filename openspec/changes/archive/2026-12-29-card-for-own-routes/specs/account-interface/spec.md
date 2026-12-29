## MODIFIED Requirements

### Requirement: Save a track in the account

The card of a track (capability `tracks`) SHALL have a bookmark: empty for a track that is not in the account and filled for a saved one. A press on the empty bookmark SHALL save the track with its waypoints and without a simplification of the line. Only an explicit press SHALL save a track. `Save` on the page of a received route SHALL NOT save the route in the account.

#### Scenario: Save

- **WHEN** a signed-in user presses the empty bookmark
- **THEN** the bookmark becomes filled, and the notice «Saved in your account» shows

#### Scenario: Save before a sign-in

- **WHEN** a person who is not signed in presses the bookmark and signs in with a code
- **THEN** the track is saved without one more press

#### Scenario: Save before a sign-in with Google

- **WHEN** a person who is not signed in presses the bookmark and signs in with Google
- **THEN** after the return to the site the track is saved once, and it is on the map once

#### Scenario: Saved track after a reload

- **WHEN** the user saves a track and reloads the page
- **THEN** the bookmark is filled, and there is no text about unsaved changes

### Requirement: Unsaved changes

After an edit of a saved track the card of the track SHALL show «Unsaved changes» with `Save` and `Save as new`. `Save` SHALL replace the saved route. `Save as new` SHALL make a second route and SHALL NOT change the first one. The last save wins.

#### Scenario: Save the changes

- **WHEN** the user edits a saved track and presses `Save`
- **THEN** the route in the account has the new line, the text goes away, and the number of routes is the same

#### Scenario: Save as new

- **WHEN** the user edits a saved track and presses `Save as new`
- **THEN** the account has one more route, the old route has the old line, and the track is linked to the new route

#### Scenario: Undo of an edit

- **WHEN** the user edits a saved track and undoes the edit
- **THEN** the card has no text about unsaved changes

#### Scenario: Route was deleted on another device

- **WHEN** the user presses `Save` and the service has no such route
- **THEN** the app saves the track as a new route

### Requirement: Failed save

When a save fails, the card of the track SHALL show the reason and `Try again`. The track SHALL stay on the map and in the browser.

#### Scenario: No connection

- **WHEN** a save does not reach the service
- **THEN** the card shows «Not saved, no connection» and `Try again`, which saves the track

#### Scenario: Lost answer

- **WHEN** the service saved a new route, but the answer was lost, and the user presses `Try again`
- **THEN** the account has one route

#### Scenario: Account is full

- **WHEN** the service answers that the account has too many routes
- **THEN** the card shows this reason, and the track stays on the map

### Requirement: Actions with a saved route

A route of the list SHALL have a menu with `Rename`, `Share route…` and `Delete from account`. `Share route…` SHALL load the saved route and SHALL open the dialog «Share route» (`route-page`, «Share dialog»). The link SHALL give a copy that later changes do not touch. The item SHALL NOT put the route on the map and SHALL NOT change the route in the account.

#### Scenario: Rename

- **WHEN** the user renames a route that is on the map
- **THEN** the list and the track have the new name, and the card has no text about unsaved changes

#### Scenario: Share a saved route

- **WHEN** the user selects `Share route…` of a route and presses «Copy link» in the dialog
- **THEN** the clipboard has the short link `/r/<key>`, and the route does not appear on the map

#### Scenario: A saved route does not load for sharing

- **WHEN** the user selects `Share route…` of a route and there is no connection
- **THEN** a message says that the route is not loaded, and no dialog opens

#### Scenario: Delete a route

- **WHEN** the user presses `Delete from account`
- **THEN** the route leaves the list, the notice «Deleted from account» with `Undo` shows for 7 seconds, and the track on the map stays as an ordinary track

#### Scenario: Undo a deletion

- **WHEN** the user presses `Undo` in the notice
- **THEN** the route is in the list again, the track on the map is linked to it, and the service gets no deletion

### Requirement: Account menu

The header of the list SHALL have a button with the first letter of the email. Its menu SHALL show the email, `Sign out` and `Delete account`.

#### Scenario: Sign out

- **WHEN** the user presses `Sign out`
- **THEN** the notice «Signed out» shows, the tracks stay on the map, and the card of a track and the panel look as before a sign-in

#### Scenario: Session ended

- **WHEN** the service answers to a save that there is no session
- **THEN** the sign-in window opens, and the save completes after the sign-in

### Requirement: Privacy page

The site SHALL have a Privacy page at `/privacy`. The page SHALL name what the account stores: the email, the saved routes, the country at sign-up, the day of the last visit, the number of routes and the dates of their saves. The page SHALL say that a copy of a route goes to the server only when the user makes a link, who can read it, and when places go to Wikimedia Commons. The page SHALL say what is not stored and that a closed account keeps its data and can be restored.

#### Scenario: Privacy page from the sign-in window

- **WHEN** the user presses `Privacy` in the sign-in window
- **THEN** the page opens in a new tab with the data that the account stores and the data that it does not store
