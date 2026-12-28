## ADDED Requirements

### Requirement: Rate of cards

The track storage SHALL accept not more than 10 cards (`POST /card/{key}`) from one IP in 60 seconds, with a counter
separate from the writes of tracks. The function `/r/` SHALL use the counter of the other Pages Functions.

#### Scenario: Flood of cards

- **WHEN** one IP sends 11 cards in a minute
- **THEN** the eleventh gets `429`, and a write of a track from this IP still passes

#### Scenario: Flood of short links

- **WHEN** one IP sends more than 1 200 requests to the functions in a minute, `/r/` included
- **THEN** the extra requests get `429`, and R2 is not read
