# account-interface

## MODIFIED Requirements

### Requirement: The app works without a sign-in

The app SHALL work without a sign-in as with one, except for the routes in the account. It SHALL NOT open the sign-in window without an action of the user. In a browser that had no sign-in, the app SHALL NOT send a request to the account service before the user starts a sign-in, except the anonymous sums of `usage-statistics`.

#### Scenario: Work without a sign-in

- **WHEN** a person who never signed in draws a track, reloads the page, exports the track and copies a link
- **THEN** everything works, no sign-in window opens, and the account service gets no request besides the anonymous sums

#### Scenario: Account service does not respond

- **WHEN** a browser that had a sign-in starts without a connection to the account service
- **THEN** the map and the tracks load as usual, and the app shows no error
