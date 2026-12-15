## ADDED Requirements

### Requirement: Route numbers of a leg

The router SHALL return, with the points of a leg, the ascent and the descent in meters and the travel time in seconds, when the BRouter response has them. The ascent SHALL be the field `filtered ascend`, the time the field `total-time`, and the descent the difference of `filtered ascend` and `plain-ascend`, not below 0. A response without these fields SHALL give the points without numbers and no error.

#### Scenario: Numbers in the response

- **WHEN** the response has `filtered ascend` 356, `plain-ascend` -75 and `total-time` 8504
- **THEN** the leg has the ascent 356 m, the descent 431 m and the time 8504 s

#### Scenario: Response without numbers

- **WHEN** the response has no field `total-time`
- **THEN** the leg has its points and no numbers
