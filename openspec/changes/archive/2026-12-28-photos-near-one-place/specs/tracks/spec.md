# tracks

## MODIFIED Requirements

### Requirement: Choice of photos for a shared route

The "Share route" dialog SHALL look for photos of Wikimedia Commons 300 m or nearer to the line and SHALL show them when there are three or more, eight at most. The photos SHALL come from different parts of the line; when fewer than eight parts have a photo, other photos near the line SHALL take the free places. Each photo SHALL have a button that removes it. The link SHALL keep the photos that are left. The search SHALL NOT delay "Copy link", and a failure of the search SHALL NOT show an error.

#### Scenario: Author removes a photo

- **WHEN** the dialog shows the found photos, the author removes one and presses "Copy link"
- **THEN** the link has the other photos and does not have the removed one

#### Scenario: Fewer than three photos

- **WHEN** the search finds two photos
- **THEN** the dialog shows no photos and the link has none

#### Scenario: Photos near one place

- **WHEN** all good photos stand near one place of the line
- **THEN** the dialog shows them, eight at most, and two photos of one author from one spot count as one

#### Scenario: Commons does not answer

- **WHEN** Wikimedia Commons answers with an error
- **THEN** the dialog shows no error and "Copy link" gives a link without photos

#### Scenario: Photos were chosen before

- **WHEN** the author opens the dialog again for a track with chosen photos
- **THEN** the dialog shows these photos and sends no request to Wikimedia Commons

#### Scenario: Line changed after the choice

- **WHEN** the author changes the line of a track with chosen photos
- **THEN** the track loses the photos
