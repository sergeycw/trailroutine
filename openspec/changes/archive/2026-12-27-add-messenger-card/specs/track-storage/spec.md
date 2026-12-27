## ADDED Requirements

### Requirement: Card of a track

The storage SHALL accept `POST /card/{key}` with a form: `title`, `description` and an optional `picture`. It SHALL
store the card only for a track that it has. The picture SHALL be a JPEG of at most 400 KB. A stored text and a stored
picture SHALL NOT change; a card without a picture SHALL take a picture later. The storage SHALL cut the name to 200
characters and the text to 500.

#### Scenario: Store a card

- **WHEN** the client sends a card with a JPEG for a stored track
- **THEN** the answer is `200`, and the storage has the texts and the picture

#### Scenario: Card of an unknown track

- **WHEN** the storage has no track with this key
- **THEN** the answer is `404`, and nothing is stored

#### Scenario: Second card

- **WHEN** a client sends another card for the same key
- **THEN** the answer is `200`, and the first texts and the first picture stay

#### Scenario: Picture is not a JPEG

- **WHEN** the picture has other bytes than a JPEG
- **THEN** the answer is `400`, and nothing is stored

#### Scenario: Card is too big

- **WHEN** the body of the request is above the limit
- **THEN** the answer is `413`
