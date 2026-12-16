## ADDED Requirements

### Requirement: Track at rest

A visible track that is not in editing SHALL have one start marker, one finish marker and arrows along its lines in the direction of travel. If the ends are less than 30 m apart, the finish marker SHALL be a dot inside the start marker. A track line under the mouse pointer SHALL glow, and the cursor SHALL be a pointer, only when a click selects the track.

#### Scenario: Direction of a track

- **WHEN** a track with a line is on the map
- **THEN** arrows along the line point from its first point to its last point

#### Scenario: Track with several segments

- **WHEN** a track has two segments
- **THEN** the start marker is at the first point of the first segment, and the finish marker is at the last point of the last segment

#### Scenario: Loop

- **WHEN** the last point of a track is at its first point
- **THEN** the finish marker is a dot inside the start marker

#### Scenario: Pointer over a track line

- **WHEN** the user moves the mouse pointer over the line of a track, and then past it
- **THEN** the line glows and the cursor is a pointer, and then the glow goes away

#### Scenario: Pointer over a track line while drawing

- **WHEN** the user draws a new track and moves the mouse pointer over the line of another track
- **THEN** that line does not glow, and the cursor stays the drawing cursor
