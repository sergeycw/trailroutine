## ADDED Requirements

### Requirement: Return to the map

The back arrow of the page, Escape and Back of the browser SHALL return to the map with the position that it had before the page. Forward SHALL open the page again. When the app started on the page, the back arrow SHALL show the map at the route. The end of the page SHALL remove a route that is not in the track list from the map, the list and the autosave. The notice «Route not added» SHALL have `Add`, which puts the route in the list. A layer that the person selected on the page SHALL stay.

#### Scenario: Back to the map

- **WHEN** the user opens the page of a route of the track list from its card and presses Back of the browser
- **THEN** the map has its previous position, and no page shows

#### Scenario: Forward to the page

- **WHEN** the user presses Forward after that
- **THEN** the page of the same track shows, and the list has no second copy

#### Scenario: Back arrow after a link

- **WHEN** a person opens a link to a route and presses the back arrow
- **THEN** the map shows at the place of the route, the address has `m=` and no `/r/`

#### Scenario: Escape closes the page

- **WHEN** the page shows, no menu and no dialog is open, and the person presses Escape
- **THEN** the map shows without the page

#### Scenario: Close without an add

- **WHEN** a person opens a link to one route and closes the page without `Add to tracks`
- **THEN** the route is not on the map, not in the track list and not in the list after a page reload, and the notice «Route not added» shows

#### Scenario: Add in the notice

- **WHEN** the person presses `Add` in the notice «Route not added»
- **THEN** the route is on the map and in the track list, and its card shows

### Requirement: Actions of a received route

The page of a received route SHALL have the actions `Add to tracks`, `GPX` and the close of the page. `Add to tracks` SHALL put the route in the track list of this browser without an account and without a sign-in, SHALL close the page and SHALL show the card of the route. The page of a route that is in the track list SHALL have `GPX` and the close of the page. The page SHALL have no action that changes the route.

#### Scenario: Add a received route

- **WHEN** a person who is not signed in opens a link to one route and presses `Add to tracks`
- **THEN** the card of the route shows in the place of the page, the track list has the route, also after a page reload, and no sign-in window opens

### Requirement: Reload of a received route

A page reload with the address `/r/<key>` of a received route that is not in the track list SHALL show the page again, and the track list SHALL keep all tracks that it had. The address of a route that is in the track list SHALL show the card of this route and SHALL NOT add a copy.

#### Scenario: Reload before an add

- **WHEN** a person opens a link to one route and reloads the page without `Add to tracks`
- **THEN** the page of the route shows with `Add to tracks`, and the track list has only the tracks that it had before

#### Scenario: Reload during a slow request of the route

- **WHEN** a person opens `/r/<key>` or `#nktl=<key>` and reloads the page before the storage answers
- **THEN** the address holds the link during the request, and the reload opens the page of the route

#### Scenario: Link opened two times

- **WHEN** a person opens a link to one route, presses `Add to tracks`, and opens the same link again
- **THEN** the card of the route shows, and the track list has this route one time

## MODIFIED Requirements

### Requirement: Photos in a link

When the search of the dialog is complete, the link SHALL hold the photos that the dialog shows. Before the end of the search the link SHALL have no photos, and its page looks for them. Found photos SHALL NOT change the route of the author. When the author removed photos, the link SHALL hold the photos that are left, or no photo block when none is left. This choice SHALL stay with the track until the line changes. A received route without a change SHALL give the same link again.

#### Scenario: Photos of the dialog are in the link

- **WHEN** the search is complete, the dialog shows five photos, and the author copies the link
- **THEN** the page of the link shows these five photos and sends no search to Wikimedia Commons, and a route of the account does not get `Save changes`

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

### Requirement: Page of a shared route

The app SHALL show the page of a route to a person who opens a link to one route that is not in the track list. A route that was added from a link and has a description or photos SHALL have the item `Route page` in the menu of its card, which opens the same page. A route that the user made or loaded from a file SHALL NOT have a page: its card shows (capability `tracks`, «Track card»).

#### Scenario: Received route

- **WHEN** a person opens a link to one route
- **THEN** the page of the route shows with `Add to tracks` and `GPX`, without `Edit`, and the description has no field

#### Scenario: Page of a saved route

- **WHEN** a route that was added from a link has a description, and the user selects `Route page` in the menu of its card
- **THEN** the page shows with the description and without `Add to tracks`

#### Scenario: Saved route without a description and photos

- **WHEN** a route that was added from a link has no description and no photos
- **THEN** the menu of its card has no `Route page`

#### Scenario: Own link

- **WHEN** the author opens the link of a route that is in the track list
- **THEN** no page shows, the card of this route shows, and the list has no second copy

#### Scenario: Click on an own route

- **WHEN** the user clicks the line of a track or its name in the list
- **THEN** no page shows, and the card of the track shows

## REMOVED Requirements

### Requirement: Way back to the map

**Reason**: `Save` means the account only, so the notice has other words.

**Migration**: «Return to the map» has the new rules.

### Requirement: Actions of a shared route

**Reason**: `Save` means the account only, so the page has `Add to tracks`.

**Migration**: «Actions of a received route» has the new rules.

### Requirement: Reload of a shared route

**Reason**: `Save` means the account only, so the page has `Add to tracks`.

**Migration**: «Reload of a received route» has the new rules.
