## ADDED Requirements

### Requirement: Edits of a saved route

After an edit of a saved track the card of the track SHALL show `Save changes`, which SHALL replace the saved route. The app SHALL NOT save the edits without a press. The menu `More` of the card and the menu of the row in the track list SHALL have `Save as new route` for a saved track with edits only. `Save as new route` SHALL make a second route and SHALL NOT change the first one. The last save wins.

#### Scenario: Save the changes

- **WHEN** the user edits a saved track and presses `Save changes`
- **THEN** the route in the account has the new line, the card shows `Saved`, and the number of routes is the same

#### Scenario: Save as new route

- **WHEN** the user edits a saved track and selects `Save as new route` in the menu `More`
- **THEN** the account has one more route, the old route has the old line, and the track is linked to the new route

#### Scenario: Undo of an edit

- **WHEN** the user edits a saved track and undoes the edit
- **THEN** the card shows `Saved`

#### Scenario: Route was deleted on another device

- **WHEN** the user presses `Save changes` and the service has no such route
- **THEN** the app saves the track as a new route

### Requirement: Account in the header of the track panel

The header of the `Tracks` panel SHALL have `Sign in` for a person who is not signed in, and `Saved` with the number of saved routes for a signed-in user. On a phone the header SHALL show each word and button in full. On a window narrower than 390 px the button that hides or shows all tracks SHALL be an item of `Tracks menu` and not a button of the header.

#### Scenario: Sign in from the list

- **WHEN** a person who is not signed in opens `Tracks`, presses `Sign in` and signs in
- **THEN** the list «Saved routes» is open, and nothing is saved

#### Scenario: Saved routes in the header

- **WHEN** a signed-in user with two saved routes opens `Tracks` and presses `Saved 2`
- **THEN** the list «Saved routes» shows the two routes

#### Scenario: Header and card on a phone

- **WHEN** the account has 128 routes, and the window is 360 or 390 px wide
- **THEN** the header shows `Saved 128` and the cross in full, each button is at least 44 px high, and the actions of the card are on one line, also for a long name with `Save changes`

### Requirement: Saved routes in the track panel

`Saved` and a sign-in from the header of the `Tracks` panel SHALL open the list «Saved routes»: the last saved first, with a small picture of the line, the name, the length and the ascent. The list SHALL close as the track list (capability `tracks`). The track list SHALL have the label «On the map» and SHALL mark the tracks that are saved in the account.

#### Scenario: Open a route

- **WHEN** the user presses a route of the list
- **THEN** the track is on the map, selected and in view, and its card shows `Saved`

#### Scenario: Open a route that is on the map

- **WHEN** the route is on the map with unsaved changes, and the user presses it in the list
- **THEN** the app selects the track of the map and keeps the changes

#### Scenario: Empty list

- **WHEN** the account has no routes
- **THEN** the list shows «Saved routes appear here»

#### Scenario: List does not load

- **WHEN** the list does not load
- **THEN** the list shows «No connection» and `Try again`, which loads it

## MODIFIED Requirements

### Requirement: Save a track in the account

The card of a track (capability `tracks`) SHALL show the button `Save` for a track that is not in the account, and the text `Saved`, which is not a button, for a saved track. The menu of a row in the track list SHALL have `Save to account` for a track that is not in the account. The save SHALL keep the waypoints and SHALL NOT simplify the line. Only an explicit press SHALL save a track: `Add to tracks` of a received route SHALL NOT save it in the account.

#### Scenario: Save

- **WHEN** a signed-in user presses `Save` in the card of a track
- **THEN** the card shows `Saved` in the place of the button, and the notice «Saved in your account» shows

#### Scenario: Save in the track menu

- **WHEN** a signed-in user selects `Save to account` in the menu of a row in the track list
- **THEN** the track is saved, and the menu does not have this item

#### Scenario: Save before a sign-in

- **WHEN** a person who is not signed in presses `Save` and signs in with a code
- **THEN** the track is saved without one more press

#### Scenario: Save before a sign-in with Google

- **WHEN** a person who is not signed in presses `Save` and signs in with Google
- **THEN** after the return to the site the track is saved once, and it is on the map once

#### Scenario: Saved track after a reload

- **WHEN** the user saves a track and reloads the page
- **THEN** the card shows `Saved`

### Requirement: Actions with a saved route

A route of the list SHALL have a menu with `Rename`, `Share route…` and `Delete from account`. `Share route…` SHALL load the saved route and SHALL open the dialog «Share route» (`route-page`, «Share dialog»). The link SHALL give a copy that later changes do not touch. The item SHALL NOT put the route on the map and SHALL NOT change the route in the account.

#### Scenario: Rename

- **WHEN** the user renames a route that is on the map
- **THEN** the list and the track have the new name, and the card shows `Saved`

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

## REMOVED Requirements

### Requirement: Unsaved changes

**Reason**: The row «Unsaved changes» goes away: the button of the card shows the state.

**Migration**: «Edits of a saved route» has the new rules.

### Requirement: List of the saved routes

**Reason**: The row under the track list goes away: the way to the saved routes is in the header of the panel.

**Migration**: «Account in the header of the track panel» and «Saved routes in the track panel» have the new rules.
