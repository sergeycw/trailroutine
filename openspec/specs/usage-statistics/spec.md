# usage-statistics Specification

## Purpose
How the owner learns how people use the site: anonymous sums per day for all browsers, and the actions of signed-in accounts. The spec sets which events exist, when each one counts, what is never collected, and how a person switches the statistics off.

## Requirements

### Requirement: Closed list of events

The app SHALL report only events from one closed list: `visit`, `new-browser`, `route-started`, `route-finished`, `route-shared`, `route-saved`, `file-saved`, `file-opened`, `link-opened`, `search-used`, `profile-opened`, `heatmap-on` and `sign-in-opened`. The service SHALL refuse a request with any other name. A report SHALL hold nothing but these names: no place, search text, name of a track or a file, link, browser name or email.

#### Scenario: An unknown event

- **WHEN** a request holds a name that is not in the list, a repeated name, no names or a body that is too large
- **THEN** the service answers `400` and stores nothing

#### Scenario: The app and the service have one list

- **WHEN** the list changes only in the app or only in the service
- **THEN** a test fails

### Requirement: Sums for all browsers

The service SHALL store for all browsers only the sum of each event of a day. A browser SHALL report an event at most once a day, in UTC. The browser itself SHALL remember what it reported, and it SHALL get no identifier. The app SHALL send the report without cookies. The service SHALL NOT connect the report with an account and SHALL NOT store or log a client address with it. A browser that cannot remember SHALL report nothing.

#### Scenario: First visit

- **WHEN** a person opens the site in a browser that never had it open
- **THEN** the browser reports `visit` and `new-browser`

#### Scenario: Second start on one day

- **WHEN** the person reloads the page or does the same action again on that day
- **THEN** the browser sends no second report of it

#### Scenario: Next day

- **WHEN** the person opens the site on the next day
- **THEN** the browser reports `visit` and not `new-browser`

#### Scenario: Open tab on the next day

- **WHEN** the tab stays open over midnight, and the person starts a route
- **THEN** the browser reports `visit` and `route-started` for the new day

#### Scenario: Two browsers on one day

- **WHEN** two browsers report `visit` on one day
- **THEN** the database holds one row for the day and the event, with the count 2

#### Scenario: A request with a cookie

- **WHEN** a browser with a sign-in reports an event for the sums
- **THEN** the request has no cookie, and the service would add nothing to an account even with one

#### Scenario: Browser without storage

- **WHEN** the storage of the browser is closed or full
- **THEN** the browser reports nothing

### Requirement: Moment of an event

The app SHALL count an action when it succeeds and only when the person did it. The start of the app, the autosaved routes and the tracks in the address SHALL NOT count as actions, except the page of a received route (`link-opened`).

#### Scenario: Path of a new route

- **WHEN** a person puts the first point of a new route, adds points, ends the edit and copies the link
- **THEN** the app counts `route-started` at the first point, `route-finished` at the end of the edit and `route-shared` after the copy

#### Scenario: Ruler and a new route without a line

- **WHEN** a person measures a distance, or ends a new route with one point
- **THEN** the app does not count `route-finished`, and the ruler is also not `route-started`

#### Scenario: Edit of an old route

- **WHEN** a person edits a route that was in the list
- **THEN** the app counts neither `route-started` nor `route-finished`

#### Scenario: Save of a route

- **WHEN** the account service stored a route of the person
- **THEN** the app counts `route-saved`

#### Scenario: Route from a link

- **WHEN** a person opens a link to a route of another person
- **THEN** the app counts `link-opened`, and it does not count the profile that the page shows

#### Scenario: Track file

- **WHEN** a person opens a file with a track and then its profile
- **THEN** the app counts `file-opened` and `profile-opened`; a file that gives no track does not count

#### Scenario: Search of a place

- **WHEN** a person types a text and chooses a place
- **THEN** the app counts `search-used` at the choice, and the report holds neither the text nor the place

#### Scenario: Strava heatmap

- **WHEN** a person turns the heatmap on
- **THEN** the app counts `heatmap-on`; a heatmap that was on at the start does not count

#### Scenario: Sign-in window

- **WHEN** a person opens the sign-in window
- **THEN** the app counts `sign-in-opened`, only in the sums

#### Scenario: Autosaved routes

- **WHEN** the app starts with the routes of the last visit
- **THEN** it counts only the visit

### Requirement: Actions of an account

For a signed-in person, the service SHALL store which events the account did on a day, how often, and the time of the first one. The service SHALL take the account only from the session. It SHALL store nothing for a closed account. The app SHALL send this report only in a browser with a sign-in. The service SHALL delete these rows after 12 months.

#### Scenario: Action of a signed-in person

- **WHEN** a signed-in person does an action two times on one day
- **THEN** the app reports both to the account and only the first one to the sums

#### Scenario: The order of the actions

- **WHEN** a signed-in person starts a route, saves it and starts another one
- **THEN** the account has one row for each event of the day, with its count and the time of the first one

#### Scenario: No sign-in in this browser

- **WHEN** a person without a sign-in uses the app
- **THEN** the app sends no request with cookies and no report for an account

#### Scenario: Nobody is signed in

- **WHEN** a report for an account comes without a valid session
- **THEN** the service answers `401` and stores nothing

#### Scenario: An event without a meaning for an account

- **WHEN** a report for an account holds `new-browser` or `sign-in-opened`
- **THEN** the service answers `400` and stores nothing

#### Scenario: A closed account

- **WHEN** a report comes with a session of a closed account
- **THEN** the service stores nothing

#### Scenario: An account that closes during the request

- **WHEN** the account closes between the check of the session and the write
- **THEN** the service stores nothing

#### Scenario: Old actions

- **WHEN** the daily cleanup runs
- **THEN** it deletes the actions that are older than 12 months, also of closed accounts, and it keeps the sums

### Requirement: Switch

The parameter `nostats` in the fragment of the address SHALL switch the statistics off in this browser, for the sums and for the account. The parameter `stats` SHALL switch them on again. The app SHALL remove the parameter from the address and SHALL keep all other parameters. A browser with Global Privacy Control SHALL report nothing.

#### Scenario: Switch-off mark

- **WHEN** a person opens `https://trailroutine.com/#nostats` and then uses the site
- **THEN** the address has no `nostats`, and the browser reports nothing, also after a reload and with a sign-in

#### Scenario: Switch back on

- **WHEN** the person opens `https://trailroutine.com/#stats`
- **THEN** the browser reports events again

#### Scenario: Switch in an open tab

- **WHEN** the person puts `#nostats` into the address of an open tab of the site
- **THEN** the switch works without a reload

#### Scenario: Switch with the parameters of a link

- **WHEN** the address also has `m=`, `l=`, `nktk=`, `nktl=`, `nktu=` or the path `/r/<key>`
- **THEN** they stay in the address without a change

#### Scenario: Mark at the old address

- **WHEN** a person opens `https://nakarte-routing.pages.dev/#nostats`
- **THEN** the switch works on `https://trailroutine.com`

#### Scenario: Global Privacy Control

- **WHEN** the browser sends the signal Global Privacy Control
- **THEN** the app reports nothing

### Requirement: Statistics do not disturb

The statistics SHALL NOT change the visible interface. A failure of the statistics SHALL NOT stop an action, show a message or go to the error tracker. The app SHALL report events only from `https://trailroutine.com`. The service SHALL answer only this origin, and it SHALL limit the reports of one client with a counter that no other operation uses.

#### Scenario: Service does not answer

- **WHEN** the service of the statistics does not answer
- **THEN** the app works as usual, shows no message and does not try again

#### Scenario: Not the site

- **WHEN** the app runs on a dev server, in a preview or in a test
- **THEN** it reports nothing

#### Scenario: Another site

- **WHEN** a page of another site sends a report
- **THEN** the service answers `403` and stores nothing

#### Scenario: Too many events from one client

- **WHEN** one client sends more reports than the limit
- **THEN** the service answers `429`, and the person can still sign in and open routes

#### Scenario: The statistics cannot be written

- **WHEN** the database refuses the write
- **THEN** the service answers `503`, and the log holds no data of the person

### Requirement: Statistics on the Privacy page

The Privacy page SHALL say what the sums and the actions of an account count, what the statistics never hold, how long the service keeps the actions, and how to switch the statistics off and on.

#### Scenario: Switch on the Privacy page

- **WHEN** a person opens `/privacy` and follows the link with `#nostats`
- **THEN** the map opens, and the browser reports nothing

### Requirement: Report for the owner

The owner SHALL read the statistics with a script and not in the app. The report SHALL show for each day the browsers, the new and the returning ones, the path and the features, and for each account its actions in the order of their first time.

#### Scenario: The owner reads the statistics

- **WHEN** the owner runs the script for a number of days
- **THEN** it prints these tables for the days up to today

#### Scenario: Each event is in the report of the owner

- **WHEN** the list gets a new event that the report does not show
- **THEN** a test fails
