# sign-in Specification

## Purpose
The optional sign-in service of trailroutine: how a person proves who they are, how long the session lives, how they leave, which limits protect the service and which data it stores.

## Requirements

### Requirement: Sign-in with Google

The service SHALL sign a person in with a Google account and return them to the page of the app where they started. The service SHALL ask Google only for the identity and the email address. The service SHALL refuse a Google account whose email address Google has not verified or whose address has a character outside ASCII.

#### Scenario: First sign-in with Google

- **WHEN** a person without an account confirms sign-in at Google
- **THEN** the service creates an account with their email address, starts a session and returns them to the page they came from

#### Scenario: Sign-in is cancelled

- **WHEN** a person refuses sign-in at Google
- **THEN** no account and no session appear, and the person returns to the app with an error code in the address

#### Scenario: Unverified Google address

- **WHEN** Google reports an email address that it has not verified
- **THEN** the service creates no account and no session

#### Scenario: A look-alike Google address

- **WHEN** Google reports a verified address that differs from the address of an account only by a letter that lower case turns into an ASCII letter
- **THEN** the service starts no session and does not join the Google account to that account

#### Scenario: The return from Google breaks

- **WHEN** the service fails while it handles the return from Google
- **THEN** the person returns to the app with the error code `unavailable`

#### Scenario: The callback comes from another browser

- **WHEN** a browser that did not start the sign-in opens the callback address with a valid state
- **THEN** no session starts

### Requirement: Sign-in with a code by email

The service SHALL send a six-digit code to an email address and SHALL sign in the person who enters it. A code SHALL work once, for 5 minutes and for at most 3 wrong attempts. A new code SHALL replace the previous one. The first sign-in SHALL create the account.

#### Scenario: Right code

- **WHEN** a person enters the code from the email within 5 minutes
- **THEN** a session starts

#### Scenario: The code is used again

- **WHEN** the same code comes a second time
- **THEN** the service refuses it

#### Scenario: Three wrong codes

- **WHEN** three wrong codes came for an address and then the right one
- **THEN** the service refuses the right code too, and the person needs a new code

#### Scenario: Expired code

- **WHEN** the right code comes later than 5 minutes after the email
- **THEN** the service refuses it

### Requirement: One address is one account

Google and a code by email with the same address SHALL open the same account.

#### Scenario: A code first, Google later

- **WHEN** a person signed in with a code and later signs in with a Google account of the same verified address
- **THEN** they get the same account

### Requirement: Session

A session SHALL last 7 days after its last renewal and SHALL be renewed at most once a day. The session SHALL live only in a cookie that page scripts cannot read, that goes only over HTTPS and that other sites cannot send in a background request. No answer body SHALL contain the session key.

#### Scenario: Who is signed in

- **WHEN** the app asks for the session of a signed-in person
- **THEN** the answer holds their email address and no session key

#### Scenario: Nobody is signed in

- **WHEN** the app asks for the session without a cookie, or with a changed or expired one
- **THEN** the answer says that nobody is signed in

#### Scenario: Sign-out

- **WHEN** a person signs out
- **THEN** the cookie is cleared, and the old cookie no longer opens the session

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

### Requirement: Limits on code emails

The service SHALL send at most 5 codes an hour and 10 codes a day to one address, and at most 100 emails a day in total. One client address SHALL get at most 20 codes a day, where an IPv6 `/64` network is one client address, and one IPv6 `/48` network at most 40. The period of a limit SHALL start with its first code. Spellings of one mailbox that differ in letter case, in a `+tag` or, at Gmail, in dots SHALL count as one address. Parallel requests SHALL NOT pass a limit.

#### Scenario: Too many codes for one address

- **WHEN** a sixth code within an hour is asked for one address from different clients
- **THEN** no email goes out, and the answer is `429` with the code `TOO_MANY_CODES`

#### Scenario: Daily total is spent

- **WHEN** the daily total of emails is spent
- **THEN** no email goes out, the answer is `503` with the code `EMAIL_UNAVAILABLE`, and sign-in with Google still works

### Requirement: An honest answer about the email

The service SHALL answer success to a request for a code only when the email service took the email.

#### Scenario: The email did not go out

- **WHEN** the email service refuses the email or is not set up, or the service fails before the send
- **THEN** the answer is `503` with the code `EMAIL_UNAVAILABLE`, not a success

### Requirement: Request rate

The service SHALL limit the rate of requests by the client address that Cloudflare reports, and SHALL NOT trust an address from other headers. A request over the limit SHALL get `429` as `worker-limits` describes.

#### Scenario: Guessing from one client

- **WHEN** one client sends more than 10 sign-in attempts with a code within 10 minutes
- **THEN** the next attempt gets `429`, also with another email address

### Requirement: Stored data

The service SHALL store of a person only the email address, the Google account number, the country at sign-up, the day of the last visit, the mark of a closed account, the saved routes, the counted actions of `usage-statistics` for 12 months, and the times of the records. It SHALL NOT store the name, the picture, the browser, a Google key, a readable sign-in code, or a history of searches and map views.

#### Scenario: Codes in the database

- **WHEN** someone reads the database without the secret of the service
- **THEN** they cannot find a valid code by trying all six-digit numbers

### Requirement: Client addresses and email addresses

The table of request rates SHALL hold a keyed hash and not the client address. A record of the client address or of the address of an email SHALL NOT live longer than two days, except the email address of an account. Logs SHALL NOT hold the client address, an email address or the query of a request.

#### Scenario: Old records

- **WHEN** a sign-in was started but not finished
- **THEN** its records are gone within two days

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

### Requirement: Steps of a sign-in with Google in the log

The service SHALL write to its log the start of a sign-in with Google, the return from Google before the service starts to process it, and the result with the time that the processing took. A line SHALL NOT hold data of the person or text from the address of the request.

#### Scenario: A finished sign-in

- **WHEN** a person signs in with Google
- **THEN** the log has the start, the return and the finish with its time

#### Scenario: The person does not come back from Google

- **WHEN** a person starts a sign-in with Google and does not return to the service
- **THEN** the log has only the start

#### Scenario: A refused sign-in

- **WHEN** the return from Google ends without a session
- **THEN** the log has the code of the refusal and the time

#### Scenario: Text in the address of the return

- **WHEN** the address of the return holds an error with any text
- **THEN** the log says that Google sent an error and does not hold the text
