## ADDED Requirements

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
