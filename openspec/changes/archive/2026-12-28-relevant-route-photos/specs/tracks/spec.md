## MODIFIED Requirements

### Requirement: Choice of photos for a shared route

The "Share route" dialog SHALL look for photos of Wikimedia Commons 200 m or nearer to the line and SHALL show them, eight at most. The photos SHALL come from different parts of the line; when fewer than eight parts have a photo, other photos near the line SHALL take the free places. Each photo SHALL have a button that removes it. The link SHALL keep the photos that are left. The search SHALL NOT delay "Copy link", and a failure of the search SHALL NOT show an error.

#### Scenario: Author removes a photo

- **WHEN** the dialog shows the found photos, the author removes one and presses "Copy link"
- **THEN** the link has the other photos and does not have the removed one

#### Scenario: One good photo

- **WHEN** the search finds one photo
- **THEN** the dialog shows it and the link has it

#### Scenario: No good photo

- **WHEN** no photo near the line passes the choice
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

## ADDED Requirements

### Requirement: Relevance of route photos

A new search for route photos SHALL take only photos that show a landscape, a trail, nature or a landmark. The app SHALL read the subject from the name of the file and from its categories on Wikimedia Commons, without the categories about the file, its author and its licence. A photo with a word for another subject, or without a word for a suitable one, SHALL be dropped. The free places SHALL stay empty when no more photos pass. Photos in links and saved tracks SHALL stay.

#### Scenario: Photo of another subject

- **WHEN** near the line there are photos of a museum item, a person, a room, an animal and one photo of a mountain
- **THEN** the dialog shows only the photo of the mountain

#### Scenario: Photo of a place on the route

- **WHEN** the name or the categories of a photo near the line say that it shows a mountain, a trail, a church or a castle
- **THEN** the dialog shows the photo

#### Scenario: Photo with words that do not say its subject

- **WHEN** the name of a photo is `DSC_0042` and its only category is a year in a city
- **THEN** the dialog does not show the photo

#### Scenario: Photo far from the line

- **WHEN** a photo of a valley stands more than 200 m from the line
- **THEN** the dialog does not show the photo

#### Scenario: Very narrow picture

- **WHEN** a panorama is more than 2.5 times wider than high
- **THEN** the dialog does not show the photo

#### Scenario: Near duplicates

- **WHEN** one author has the photos "Alp 01" and "Alp 02" less than 500 m apart
- **THEN** the dialog shows only one of them
