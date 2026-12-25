# saved-routes Specification

## Purpose
The routes that a signed-in person saves in the account: what the app can do with them, who can see them and which limits protect the storage.

## Requirements

### Requirement: Own routes of a person

A signed-in person SHALL be able to save a route, list their routes, and open, replace, rename and delete one of them. The service SHALL keep the track string of the app (`nktk`) byte for byte, without simplification. The last save SHALL win: the service SHALL NOT compare a save with the version on another device. A new name SHALL NOT change the time of the save.

#### Scenario: Save and open

- **WHEN** a person saves a route and then opens it
- **THEN** the answer holds the same name, track string, length, ascent and outline

#### Scenario: The list

- **WHEN** a person asks for the list of their routes
- **THEN** the answer holds the routes without the track strings, the last saved route first

#### Scenario: Replace

- **WHEN** a person saves an opened route again
- **THEN** the route has the new content and a new time of the save, and the list has no second route

#### Scenario: Rename

- **WHEN** a person renames a route
- **THEN** only the name of the route changes

#### Scenario: Delete

- **WHEN** a person deletes a route
- **THEN** the route is gone from the list, and the answer to a request for it is `404`

### Requirement: Routes are private

The service SHALL give and change a route only for the account that saved it. The answer for a route of another account SHALL be the same as the answer for a missing route. The service SHALL take the owner, the identifier, the size and the times of a route only from itself, not from the request. The origin rule of `sign-in` («Only the app can call the service») SHALL apply to these operations too.

#### Scenario: A route of another person

- **WHEN** a person opens, replaces, renames or deletes a route of another account by its identifier
- **THEN** the answer is `404` with the code `ROUTE_NOT_FOUND`, the same as for a missing route, and the route does not change

#### Scenario: Nobody is signed in

- **WHEN** a request for routes comes without a session
- **THEN** the answer is `401` with the code `NOT_SIGNED_IN`, and nothing changes

#### Scenario: Another site

- **WHEN** a page of another site sends a request for routes with the cookie of a signed-in person
- **THEN** the answer is `403`, and nothing changes

#### Scenario: An account that closes during a request

- **WHEN** the account closes after the service checked the session and before it reads or writes the route
- **THEN** the service gives no route and changes no route

### Requirement: Limits of saved routes

A track string SHALL be at most 1,900,000 characters. An account SHALL hold at most 500 routes and at most 50,000,000 characters of track strings. Parallel saves SHALL NOT pass a limit. A refused save SHALL NOT change the saved route. The rate of requests for routes SHALL have its own limit per client address, as `worker-limits` describes, separate from the limit of the sign-in.

#### Scenario: The largest route

- **WHEN** a person saves a route with a track string of 1,900,000 characters
- **THEN** the service saves it, and it opens without changes

#### Scenario: A route that is too large

- **WHEN** the track string is longer than the limit
- **THEN** the answer is `413` with the code `ROUTE_TOO_LARGE`, and the saved route stays as it was

#### Scenario: Too many routes

- **WHEN** an account with 500 routes saves one more
- **THEN** the answer is `409` with the code `TOO_MANY_ROUTES`, and a replacement of a saved route still works

#### Scenario: The storage of the account is full

- **WHEN** a save would bring the track strings of the account over the total limit
- **THEN** the answer is `409` with the code `STORAGE_FULL`

#### Scenario: Request rate

- **WHEN** one client sends more than 60 requests for routes in a minute
- **THEN** the next request for routes gets `429`, and the session check of the sign-in still works

### Requirement: Space for the sign-in

When the database is almost full, the service SHALL refuse saves of routes, so that the sign-in keeps its space.

#### Scenario: The database is almost full

- **WHEN** the database holds more than 8,000,000,000 bytes and a person saves a route
- **THEN** the answer is `503` with the code `UNAVAILABLE`, and sign-in, reading and deletion of routes work

### Requirement: Logs hold no routes

The logs of the service SHALL NOT hold the name or the content of a route.

#### Scenario: The database fails

- **WHEN** the database refuses a save
- **THEN** the answer is `503`, and the log holds no name and no track string
