## MODIFIED Requirements

### Requirement: Photos in a link

When the search of the dialog is complete, the link SHALL hold the photos that the dialog shows. Before the end of the search the link SHALL have no photos, and its page looks for them. Found photos SHALL NOT change the route of the author. When the author removed photos, the link SHALL hold the photos that are left, or no photo block when none is left. This choice SHALL stay with the track until the line changes. A received route without a change SHALL give the same link again.

#### Scenario: Photos of the dialog are in the link

- **WHEN** the search is complete, the dialog shows five photos, and the author copies the link
- **THEN** the page of the link shows these five photos and sends no search to Wikimedia Commons, and a route of the account does not get «Unsaved changes»

#### Scenario: Link before the end of the search

- **WHEN** the author copies the link while the dialog looks for more photos
- **THEN** the link has no photos, and its page looks for them

#### Scenario: Received route goes on with the same link

- **WHEN** a person saved a route from a link and copies its link without a change
- **THEN** the clipboard gets the first link

#### Scenario: Author removes a photo

- **WHEN** the author removes one of the found photos and copies the link
- **THEN** the page of the link shows the photos that are left

#### Scenario: Author removes all photos

- **WHEN** the author removes each photo, and a person opens the new link
- **THEN** the page has no photo block, and the app sends no request to Wikimedia Commons

#### Scenario: Line changed after the choice

- **WHEN** the author changes the line of a route with chosen photos and opens the dialog
- **THEN** the dialog looks for photos again
