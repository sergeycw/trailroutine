# account-interface Specification

## Purpose
The interface of the optional sign-in: the sign-in window, routes saved in the account, the account menu, the closing of the account and the Privacy page. The rules of the service itself are in the specs of the account service.

## Requirements

### Requirement: The app works without a sign-in

The app SHALL work without a sign-in as with one, except for the routes in the account. It SHALL NOT open the sign-in window without an action of the user. In a browser that had no sign-in, the app SHALL NOT send a request to the account service before the user starts a sign-in, except the anonymous sums of `usage-statistics`.

#### Scenario: Work without a sign-in

- **WHEN** a person who never signed in draws a track, reloads the page, exports the track and copies a link
- **THEN** everything works, no sign-in window opens, and the account service gets no request besides the anonymous sums

#### Scenario: Account service does not respond

- **WHEN** a browser that had a sign-in starts without a connection to the account service
- **THEN** the map and the tracks load as usual, and the app shows no error

### Requirement: Sign-in window

The app SHALL offer Google and a six-digit email code in one window with a link to the Privacy page. The sixth digit SHALL send the code. The window SHALL show the reason of a failure at the place where it occurred, and the app SHALL keep the tracks in every failure.

#### Scenario: Sign-in with a code

- **WHEN** the user types the email, presses `Send code` and types the six digits
- **THEN** the user is signed in without one more press, and the window closes

#### Scenario: Wrong code

- **WHEN** the user types a wrong code
- **THEN** the window shows «Wrong code. 2 attempts left» and clears the digits; after the third wrong code the window asks for a new code

#### Scenario: Emails are not available

- **WHEN** the service answers that it cannot send emails
- **THEN** the window shows «Email codes are not available today. Use Google»

#### Scenario: No network

- **WHEN** the request for a code does not reach the service
- **THEN** the window shows «No connection. Your track is still in this browser» and `Try again`, which sends the request again

#### Scenario: Another code

- **WHEN** 60 seconds passed after the code was sent
- **THEN** `Send again` becomes available and sends a new code

#### Scenario: Google

- **WHEN** the user presses `Continue with Google`, signs in and returns to the site
- **THEN** the map has the same position, the tracks are in place, and the user is signed in

#### Scenario: Google does not work

- **WHEN** Google returns an error
- **THEN** the sign-in window opens with a text about it, and the address has no `error` parameter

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

### Requirement: Account menu

The header of the list SHALL have a button with the first letter of the email. Its menu SHALL show the email, `Sign out` and `Delete account`.

#### Scenario: Sign out

- **WHEN** the user presses `Sign out`
- **THEN** the notice «Signed out» shows, the tracks stay on the map, and the card of a track and the panel look as before a sign-in

#### Scenario: Session ended

- **WHEN** the service answers to a save that there is no session
- **THEN** the sign-in window opens, and the save completes after the sign-in

### Requirement: Closing of the account

`Delete account` SHALL ask for a confirmation. The text SHALL say that the account closes, that the saved routes are kept and that support can restore them. The app SHALL NOT promise that the data is erased.

#### Scenario: Close the account

- **WHEN** the user confirms the closing
- **THEN** the user is signed out, and the tracks stay on the map and in the browser

#### Scenario: Old sign-in

- **WHEN** the service asks for a new sign-in before the closing
- **THEN** the dialog offers `Sign in again` and returns to the confirmation after the sign-in

#### Scenario: Sign-in to a closed account

- **WHEN** a person signs in to a closed account with a code or with Google
- **THEN** the app says that the account is closed and its routes are kept, and `Write to support` opens the feedback form

### Requirement: Privacy page

The site SHALL have a Privacy page at `/privacy`. The page SHALL name what the account stores: the email, the saved routes, the country at sign-up, the day of the last visit, the number of routes and the dates of their saves. The page SHALL say that a copy of a route goes to the server only when the user makes a link, who can read it, and when places go to Wikimedia Commons. The page SHALL say what is not stored and that a closed account keeps its data and can be restored.

#### Scenario: Privacy page from the sign-in window

- **WHEN** the user presses `Privacy` in the sign-in window
- **THEN** the page opens in a new tab with the data that the account stores and the data that it does not store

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
