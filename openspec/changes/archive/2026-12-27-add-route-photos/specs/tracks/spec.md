## ADDED Requirements

### Requirement: Choice of photos for a shared route

The "Share route" dialog SHALL look for photos of Wikimedia Commons 300 m or nearer to the line and SHALL show them when there are three or more, eight at most. Each photo SHALL have a button that removes it. The link SHALL keep the photos that are left. The search SHALL NOT delay "Copy link", and a failure of the search SHALL NOT show an error.

#### Scenario: Author removes a photo

- **WHEN** the dialog shows the found photos, the author removes one and presses "Copy link"
- **THEN** the link has the other photos and does not have the removed one

#### Scenario: Fewer than three photos

- **WHEN** the search finds two photos
- **THEN** the dialog shows no photos and the link has none

#### Scenario: Commons does not answer

- **WHEN** Wikimedia Commons answers with an error
- **THEN** the dialog shows no error and "Copy link" gives a link without photos

#### Scenario: Photos were chosen before

- **WHEN** the author opens the dialog again for a track with chosen photos
- **THEN** the dialog shows these photos and sends no request to Wikimedia Commons

#### Scenario: Line changed after the choice

- **WHEN** the author changes the line of a track with chosen photos
- **THEN** the track loses the photos

### Requirement: Photos of a shared route

The route panel SHALL show the photos of the link as a row. A photo under the mouse or in focus SHALL have a dot on the map. A click SHALL open the photo in full size with its author, its licence, a link to its page on Wikimedia Commons and its distance from the start. The app SHALL load pictures only from Wikimedia hosts, whatever the link contains.

#### Scenario: Link with photos

- **WHEN** the user opens a link to a route with photos
- **THEN** the route panel shows the row "Photos nearby" with these photos

#### Scenario: Photo in full size

- **WHEN** the user clicks a photo of the row
- **THEN** the photo opens in full size with its author, its licence and its number in the row
- **AND** the arrow keys go to the next and the previous photo

#### Scenario: Place of a photo

- **WHEN** the user moves the mouse over a photo of the row
- **THEN** a dot on the map shows the place of the photo until the mouse leaves it

#### Scenario: Wrong photo data in a link

- **WHEN** a link has a photo with a wrong file name or coordinates
- **THEN** the app drops this photo and opens the route with the other photos
