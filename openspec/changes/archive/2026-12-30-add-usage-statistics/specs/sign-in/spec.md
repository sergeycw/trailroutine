# sign-in

## MODIFIED Requirements

### Requirement: Only the app can call the service

The service SHALL answer only requests from the exact origin `https://trailroutine.com`; the return from Google is the one exception. The service SHALL offer only the operations of this spec, of `saved-routes` and of `usage-statistics`, and it SHALL return a person only to a page of the app.

#### Scenario: Another site

- **WHEN** a page of another site sends any request of the app with the cookie of a signed-in person
- **THEN** the service answers `403` and changes nothing

#### Scenario: A foreign return address

- **WHEN** a request asks to return the person to another site after sign-in
- **THEN** the service refuses the request

#### Scenario: Another operation of the library

- **WHEN** a request calls an operation that none of these specs names
- **THEN** the answer is `404`

### Requirement: Stored data

The service SHALL store of a person only the email address, the Google account number, the country at sign-up, the day of the last visit, the mark of a closed account, the saved routes, the counted actions of `usage-statistics` for 12 months, and the times of the records. It SHALL NOT store the name, the picture, the browser, a Google key, a readable sign-in code, or a history of searches and map views.

#### Scenario: Codes in the database

- **WHEN** someone reads the database without the secret of the service
- **THEN** they cannot find a valid code by trying all six-digit numbers

### Requirement: Closing an account

A signed-in person SHALL be able to close their account. The service SHALL mark the account as closed and SHALL end all its sessions at once. Nobody SHALL read or change anything in a closed account through the service. The account, its sign-in methods, its routes and its account statistics SHALL stay in the database without a time limit, and no scheduled cleanup SHALL remove them. The service SHALL close an account only in a session that started less than a day ago.

#### Scenario: The account is closed

- **WHEN** a person who signed in today closes the account
- **THEN** sessions on all devices stop working, and the account and its routes stay in the database, also after the daily cleanup

#### Scenario: Old session

- **WHEN** a person who signed in two days ago closes the account
- **THEN** nothing changes, and the answer asks for a new sign-in

#### Scenario: A session that appears during the closing

- **WHEN** a sign-in adds a session to the account at the moment of the closing
- **THEN** this session opens nothing, and it does not work after the owner of the service opens the account again
