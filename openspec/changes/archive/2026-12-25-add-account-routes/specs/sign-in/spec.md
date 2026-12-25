# Spec Delta

## REMOVED Requirements

### Requirement: Account deletion

**Reason**: The owner decided on 2026-12-25 to keep the data of a person who leaves.

**Migration**: "Closing an account" replaces it: `POST /auth/close-account` in place of `POST /auth/delete-user`. No app calls the old operation.

## MODIFIED Requirements

### Requirement: Only the app can call the service

The service SHALL answer only requests from the exact origin `https://trailroutine.com`; the return from Google is the one exception. The service SHALL offer only the operations of this spec and of `saved-routes`, and it SHALL return a person only to a page of the app.

#### Scenario: Another site

- **WHEN** a page of another site sends any request of the app with the cookie of a signed-in person
- **THEN** the service answers `403` and changes nothing

#### Scenario: A foreign return address

- **WHEN** a request asks to return the person to another site after sign-in
- **THEN** the service refuses the request

#### Scenario: Another operation of the library

- **WHEN** a request calls an operation that neither spec names
- **THEN** the answer is `404`

### Requirement: Stored data

The service SHALL store of a person only the email address, the Google account number, the country at sign-up, the day of the last visit, the mark of a closed account, the saved routes and the times of the records. It SHALL NOT store the name, the picture, the browser, a Google key, a readable sign-in code, or a history of searches and map views.

#### Scenario: Codes in the database

- **WHEN** someone reads the database without the secret of the service
- **THEN** they cannot find a valid code by trying all six-digit numbers

## ADDED Requirements

### Requirement: Client addresses and email addresses

The table of request rates SHALL hold a keyed hash and not the client address. A record of the client address or of the address of an email SHALL NOT live longer than two days, except the email address of an account. Logs SHALL NOT hold the client address, an email address or the query of a request.

#### Scenario: Old records

- **WHEN** a sign-in was started but not finished
- **THEN** its records are gone within two days

### Requirement: Closing an account

A signed-in person SHALL be able to close their account. The service SHALL mark the account as closed and SHALL end all its sessions at once. Nobody SHALL read or change anything in a closed account through the service. The account, its sign-in methods, its routes and its statistics SHALL stay in the database without a time limit, and no scheduled cleanup SHALL remove them. The service SHALL close an account only in a session that started less than a day ago.

#### Scenario: The account is closed

- **WHEN** a person who signed in today closes the account
- **THEN** sessions on all devices stop working, and the account and its routes stay in the database, also after the daily cleanup

#### Scenario: Old session

- **WHEN** a person who signed in two days ago closes the account
- **THEN** nothing changes, and the answer asks for a new sign-in

#### Scenario: A session that appears during the closing

- **WHEN** a sign-in adds a session to the account at the moment of the closing
- **THEN** this session opens nothing, and it does not work after the owner of the service opens the account again

### Requirement: Sign-in to a closed account

The service SHALL refuse a sign-in to a closed account with the code `ACCOUNT_CLOSED`. It SHALL NOT start a session, open the account again or create a second account. The service SHALL give this code only after the person proved that the address is theirs, with the right code from the email or with the return from Google. After the owner of the service clears the mark, the person SHALL sign in as before and SHALL get the same account with the same routes.

#### Scenario: A code by email

- **WHEN** a person asks for a code for the address of a closed account and enters it
- **THEN** the request for the code and a wrong code get the same answers as for an open account, and the right code gets `403` with the code `ACCOUNT_CLOSED`

#### Scenario: Google

- **WHEN** a person returns from Google with the account that opened a closed account
- **THEN** they return to the app with `error=ACCOUNT_CLOSED`, and no session starts

#### Scenario: Google that was not joined to the account

- **WHEN** a person returns from Google with the verified address of a closed account that they opened with codes
- **THEN** they return to the app with `error=ACCOUNT_CLOSED`, and the Google account is not joined

#### Scenario: The owner opens the account again

- **WHEN** the owner of the service clears the mark and the person signs in
- **THEN** they get the same account

### Requirement: Account statistics

The service SHALL store the country that Cloudflare reports at sign-up, for both ways of sign-in, and no country when it is unknown or the request comes through Tor. The service SHALL store the day of the last visit of a signed-in person and SHALL write it at most once a day. A failure of the statistics SHALL NOT stop the request of the person. The service SHALL count routes only by their number and dates and SHALL NOT read their content for statistics.

#### Scenario: A new account

- **WHEN** a person creates an account with a code
- **THEN** the account has the two letters of the country and the day of the visit

#### Scenario: A new account with Google

- **WHEN** a person creates an account with Google
- **THEN** the account has the two letters of the country and the day of the visit

#### Scenario: The country is unknown

- **WHEN** Cloudflare reports no country, an unknown country or Tor
- **THEN** the account has no country

#### Scenario: One write a day

- **WHEN** a signed-in person comes several times in one day
- **THEN** the service writes the day of the visit once

#### Scenario: The visit cannot be recorded

- **WHEN** the write of the visit fails
- **THEN** the person gets the usual answer, and the log holds no data of the person
