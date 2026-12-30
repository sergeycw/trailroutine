# route-page Specification

## Purpose
The page of a route that a person opened from a link: its content and actions, its address and the save of the route. The dialog «Share route» that makes the link, the upload of the route, and the compatibility with old links.

## Requirements

### Requirement: Map without a page

The page SHALL NOT show after a click on a track, after the end of an edit, after the load of files, after a link with several tracks and while a line is in editing. One loaded track SHALL show its card. For several tracks of one load the track list SHALL open. Tracks that the app restores from the last session SHALL open no page and no card.

#### Scenario: One file

- **WHEN** the user opens one GPX file with one track
- **THEN** no page shows, and the card of that track shows

#### Scenario: Several files

- **WHEN** the user opens two files in one load
- **THEN** no page shows, the two tracks are on the map, and the track list is open

#### Scenario: Restored tracks

- **WHEN** the user comes back to the app that has saved tracks, with a plain address
- **THEN** the tracks are on the map and no page shows

### Requirement: Content of the page

The page SHALL show the name, the length, the ascent, the descent and the highest point, the photos, the description, the elevation profile and the points of the route. The point of the profile under the pointer SHALL show on the map.

#### Scenario: Point of the route

- **WHEN** the person presses a point of the list on the page
- **THEN** the map goes to that point

### Requirement: Numbers on the page

The numbers SHALL come from the elevation profile; until the profile has data, the ascent and the descent of the router SHALL show. A route whose every leg has the numbers of the router SHALL also show the travel time with the activity. A number that is not known SHALL NOT show. While a leg waits for the router, the length SHALL have the sign «≈».

#### Scenario: Numbers of the page

- **WHEN** the route is 1 km long and climbs 90 m without a descent
- **THEN** the page shows the length `1.00 km`, the ascent `90 m` and the descent `0 m`

#### Scenario: Numbers of a routed track

- **WHEN** each leg is routed as Hiking, with 600 m of ascent, 431 m of descent and 12104 s of time in total
- **THEN** the page shows `~3 h 20 min` with `Hiking`

#### Scenario: No elevation data

- **WHEN** the elevation service does not respond
- **THEN** the page shows the length, no ascent, and `Retry` in the place of the profile

### Requirement: Photos on the page

The page SHALL look for photos of Wikimedia Commons 200 m or nearer to the line, and SHALL show them, eight at most. Photos of different parts of the line SHALL go first. The app SHALL load pictures only from Wikimedia hosts, whatever the link contains. Without photos the page SHALL have no empty block, and a failure of the search SHALL NOT show an error.

#### Scenario: One good photo

- **WHEN** the search finds one photo
- **THEN** the page shows it

#### Scenario: No good photo

- **WHEN** no photo near the line passes the choice
- **THEN** the page has no photo block

#### Scenario: Photo in full size

- **WHEN** the person presses a photo
- **THEN** it opens in full size with its author, its licence and its number, and the arrow keys go to the next and the previous photo

#### Scenario: Place of a photo

- **WHEN** the mouse is over a photo of the page
- **THEN** a dot on the map shows its place

#### Scenario: Wrong photo data in a link

- **WHEN** a link has a photo with a wrong file name or coordinates
- **THEN** the app drops this photo and opens the route with the other photos

### Requirement: Relevance of route photos

A new search for route photos SHALL take only photos that show a landscape, a trail, nature or a landmark. The app SHALL read the subject from the name of the file and from its categories on Wikimedia Commons, without the categories about the file, its author and its licence. A photo with a word for another subject, or without a word for a suitable one, SHALL be dropped. The free places SHALL stay empty when no more photos pass. Photos in links and saved tracks SHALL stay.

#### Scenario: Photo of another subject

- **WHEN** near the line there are photos of a museum item, a person, a room, an animal and one photo of a mountain
- **THEN** the page shows only the photo of the mountain

#### Scenario: Photo of a place on the route

- **WHEN** the name or the categories of a photo near the line say that it shows a mountain, a trail, a church or a castle
- **THEN** the page shows the photo

#### Scenario: Photo with words that do not say its subject

- **WHEN** the name of a photo is `DSC_0042` and its only category is a year in a city
- **THEN** the page does not show the photo

#### Scenario: Photo far from the line

- **WHEN** a photo of a valley stands more than 200 m from the line
- **THEN** the page does not show the photo

#### Scenario: Very narrow picture

- **WHEN** a panorama is more than 2.5 times wider than high
- **THEN** the page does not show the photo

#### Scenario: Near duplicates

- **WHEN** one author has the photos "Alp 01" and "Alp 02" less than 500 m apart
- **THEN** the page shows only one of them

### Requirement: 3D view of a route

The page of a route with fewer than three photos SHALL show one 3D view: a still picture of the terrain with satellite imagery and the whole line in the color of the route. The view SHALL stand in the place of the photos, or after them when the page has one or two. The view SHALL have a text alternative with the name of the route, and the sources of the imagery and of the relief SHALL be visible on it.

#### Scenario: Route without photos

- **WHEN** a person opens the page of a mountain route, and the search finds no photos
- **THEN** the page shows a 3D view of the route in the place of the photos

#### Scenario: Route with one found photo

- **WHEN** the search finds one photo
- **THEN** the page shows the photo and the 3D view after it

#### Scenario: Route with two photos

- **WHEN** the link holds two photos
- **THEN** the page shows the two photos and the 3D view after them

#### Scenario: Route with three photos

- **WHEN** the search finds three photos
- **THEN** the page shows the photos and loads nothing for a 3D view

#### Scenario: Photo search fails

- **WHEN** Commons does not answer
- **THEN** the page shows the 3D view

#### Scenario: Picture of the route

- **WHEN** the app draws the view
- **THEN** the picture has the line in the color of the route, and no second map stays on the page

#### Scenario: Name and sources of the view

- **WHEN** the view of the route «Omalo → Dartlo» is on the page
- **THEN** a screen reader reads «3D view of Omalo → Dartlo», and the picture shows the sources of the imagery and of the relief with links

#### Scenario: Camera shows the whole route

- **WHEN** the app chooses the camera for a route in the mountains
- **THEN** each part of the line is inside the picture, and the camera is above the ground

#### Scenario: Mountain next to the route

- **WHEN** a high wall stands along one side of the route
- **THEN** the camera does not stand behind the wall

#### Scenario: Route across 180°

- **WHEN** the line goes across the 180° meridian
- **THEN** the view shows the terrain on both sides of it

#### Scenario: Few tiles for the relief

- **WHEN** the app loads the relief of a route
- **THEN** it loads a small number of tiles, also where the corners of large tiles meet

#### Scenario: Another color of the route

- **WHEN** the color of the route changes some minutes after the page opened
- **THEN** the view gets the new color

#### Scenario: Line changes during the drawing

- **WHEN** the line of the route changes before the view is ready
- **THEN** the page shows the view of the new line

### Requirement: Page without a 3D view

A flat route SHALL have no 3D view. When the view cannot be drawn, the page SHALL have no empty block and no message, and the app SHALL NOT send an error report. The page SHALL load the view only when its place comes to the screen, and SHALL keep no second map after the drawing. The link, the account and the saved tracks SHALL NOT hold the view.

#### Scenario: Flat route

- **WHEN** the terrain around the route has a small range of heights
- **THEN** the page has no view and loads no imagery for it

#### Scenario: Route without a length

- **WHEN** all points of a segment are in one place
- **THEN** the route has no view

#### Scenario: View below the screen

- **WHEN** the place of the view is below the screen
- **THEN** the page loads nothing for the view until the person scrolls to it

#### Scenario: Relief is not available

- **WHEN** the relief service does not answer
- **THEN** the page has no block and no message

#### Scenario: Imagery is not available

- **WHEN** the imagery service does not answer
- **THEN** the page has no block and no message

#### Scenario: Browser without WebGL

- **WHEN** the browser gives no WebGL context for the picture
- **THEN** the page has no block and no message

#### Scenario: Page closes before the picture is ready

- **WHEN** the person leaves the page during the drawing
- **THEN** the app stops the drawing and removes its map

### Requirement: Link to a route that is not there

The address `/r/<key>` of a key that the storage does not have SHALL show «Route not found» with a button to the map. When the storage does not answer, the page SHALL show «The route did not load» with `Try again`.

#### Scenario: Unknown key

- **WHEN** a person opens `/r/<key>` and the storage answers `404`
- **THEN** the page shows «Route not found», and `Open the map` shows the map

#### Scenario: Storage is down

- **WHEN** a person opens `/r/<key>`, the storage does not answer, and the person presses `Try again` later
- **THEN** the page shows «The route did not load», and after the press the route opens

### Requirement: Old links stay valid

Each link that a previous version of the app or the old client made SHALL open the same tracks: the same lines, names, descriptions, points and chosen photos. This includes `/r/<key>`, `#nktl=` with one or several keys, with one or several tracks, `nktk=`, `nktu=`, `nktp=` and `nktj=`. A route without new content SHALL give the same stored string as the previous version, so the same key. New content SHALL use only new optional fields of the string.

#### Scenario: Stored route of the previous version

- **WHEN** a person opens `/r/<key>` or `#nktl=<key>` of a stored string with a description and photos that the previous version wrote
- **THEN** the page shows this name, line, description and these photos, and the address is `/r/<key>`

#### Scenario: Stored string with several tracks

- **WHEN** a person opens `/r/<key>` or `#nktl=<key>` of a string with two tracks
- **THEN** the two tracks are on the map, no page shows, and the address has no `/r/`

#### Scenario: Several keys in one old link

- **WHEN** a person opens `#nktl=<key>/<key>` of two stored strings
- **THEN** the tracks of the two strings are on the map, and no page shows

#### Scenario: Old link with a key that is not the md5 of the string

- **WHEN** a person opens `#nktl=<key>` with a key of the old client, which is not the md5 of the string
- **THEN** the page of the route shows, the address has the key of the link, and the app stores nothing

#### Scenario: Same key as before

- **WHEN** the app stores a route that the previous version stored
- **THEN** the string and the key are the same

#### Scenario: New string in the previous version

- **WHEN** a reader that does not know the new field reads the string of a route without photos
- **THEN** it reads the name, the line and the description without an error

#### Scenario: Page of a track that the previous version saved

- **WHEN** the autosave has tracks that the previous version wrote
- **THEN** the tracks open as before, each one is an own track, and a click on it shows its card

### Requirement: Place of the page

On a wide window the page SHALL be a floating panel at the left, 440 px wide at most, with a gap to the edges of the window. Its height SHALL follow its content up to the height of the window. When the content does not fit, it SHALL scroll, and the row of buttons SHALL stay in place. The map with its controls SHALL stay to the right of the panel. The map SHALL show the full route in the part that the page does not cover. The attribution and the scale of the map SHALL stay visible.

#### Scenario: Route next to the page

- **WHEN** the page opens on a wide window
- **THEN** the full line is on the map to the right of the page, and the scale and the attribution are to the right of the page

#### Scenario: Low window

- **WHEN** the content of the page is higher than a wide window
- **THEN** the page keeps a gap to the top and to the bottom of the window, and the buttons stay in place while the content scrolls

### Requirement: Page on a phone

On a phone the page SHALL be a floating sheet above the map, not higher than its content, and a button SHALL show the map in the full window with the profile; the same place SHALL have the button that returns the page. The map SHALL show the full route in the part that the page does not cover.

#### Scenario: Page on a phone

- **WHEN** the page opens on a phone
- **THEN** the map with the line is above the page, and the content of the page scrolls

#### Scenario: Short page on a phone

- **WHEN** the content of the page is lower than the sheet in its middle position
- **THEN** the sheet ends at its content, without an empty place below it

#### Scenario: Full map on a phone

- **WHEN** the user presses `Full-screen map` and then `Close the full-screen map`
- **THEN** the map covers the window with the profile at the bottom, and then the page shows again

### Requirement: Name of the route on the page

The name of the route SHALL have the full width of the page, below the row of buttons, and SHALL take two lines at most. A name that needs more lines SHALL end with an ellipsis, and a press on it SHALL show the full name; the next press SHALL cut it again. The keyboard SHALL do the same.

#### Scenario: Long name of a route

- **WHEN** the name is a file name that needs more than two lines, and the person presses it
- **THEN** the page shows two lines of the name before the press and the full name after it

#### Scenario: Short name of a route

- **WHEN** the name fits in two lines
- **THEN** the page shows the full name, and the name is not a button

### Requirement: Block of photos on the page

The page SHALL show the photos as one block with the first photo larger than the others, on a wide window and on a phone. The block SHALL show five photos at most; the last one SHALL show the number of the photos that are not in the block. The full-size view SHALL have all photos.

#### Scenario: Many photos

- **WHEN** the route has eight photos
- **THEN** the block shows five of them with `+3` on the last one, and a press on it opens photo 5 of 8

### Requirement: Share dialog

The button `Share` of the track card, the item `Share route…` in the menu of a row of the track list and the item `Share route…` of a saved route SHALL open the same dialog «Share route». The dialog SHALL be the only way to send the link of one route. It SHALL have the field of the description (2000 characters at most), the photos, `Cancel` and the main button.

#### Scenario: Share from the card

- **WHEN** the user presses `Share` of the card, writes a description and presses «Copy link» on a computer
- **THEN** the clipboard has `<origin>/r/<key>`, the dialog closes, «Link copied» shows, and the link opens the route with the description

#### Scenario: Share from the list

- **WHEN** the user selects `Share route…` in the menu of a row of the track list
- **THEN** the same dialog opens

### Requirement: Main button of the share dialog

When the primary pointer is a finger and the browser has a share sheet, the name of the main button SHALL be «Share», and it SHALL open the sheet. Otherwise its name SHALL be «Copy link», and one press SHALL copy the link. The main button SHALL work at any moment and SHALL NOT wait for the search of photos. While the link waits for the storage or for the picture for messengers, the button SHALL show the wait. After the link is out, the dialog SHALL close; a copy SHALL show «Link copied».

#### Scenario: Share sheet

- **WHEN** the browser of a phone has a share sheet and the user presses «Share» in the dialog
- **THEN** the sheet opens with the name of the route and `<origin>/r/<key>`, and a closed sheet shows no error and keeps the dialog open

#### Scenario: Dialog on a phone

- **WHEN** the dialog with eight photos opens in a window of 390×844
- **THEN** `Cancel` and the main button are on the screen

### Requirement: Description in the share dialog

The description of the dialog SHALL go to the link that this dialog makes and SHALL stay with the track. `Cancel` and Escape SHALL drop the changes of the dialog.

#### Scenario: Close without a link

- **WHEN** the user writes a text in the dialog and presses `Cancel`
- **THEN** the dialog closes, the track has no description, and the storage gets nothing

#### Scenario: Description stays after a reload

- **WHEN** the user sends a link with a description, reloads the page and opens the dialog of the same route
- **THEN** the field has the description

### Requirement: Choice of photos

The search of photos SHALL start when the dialog «Share route» opens. While it runs, the dialog SHALL say that the app looks for photos. When the search finds no photos or fails, the dialog SHALL have no photos and no error. Each photo SHALL have a button that removes it from the link.

#### Scenario: Photos are on the way

- **WHEN** the dialog is open, and Wikimedia Commons did not answer yet
- **THEN** the dialog says that it looks for photos, and the main button copies the link

#### Scenario: More photos are on the way

- **WHEN** the dialog shows the first photos, and the search still runs
- **THEN** the dialog says that it looks for more photos until the search ends

#### Scenario: Commons does not answer

- **WHEN** the search of photos fails
- **THEN** the dialog shows no error and no photos, and the main button copies the link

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

### Requirement: Description that nobody edits on the page

The page SHALL show the description of the route as plain text with its line breaks, without a field and without a button to change it. The author writes the description in the dialog «Share route» («Share dialog»).

#### Scenario: HTML in a description

- **WHEN** the description has the text `<b>steep</b>`
- **THEN** the page shows this text as it is

### Requirement: Address of an open page

While the page is open, the address SHALL be `/r/<key>`, where the key belongs to the present state of the route. Without the page the address SHALL be the address of the map: the card of a track SHALL NOT change it. The search field SHALL recognise `/r/<key>` as a link to a track.

#### Scenario: Open a short link

- **WHEN** a person opens `/r/<key>` of a stored route
- **THEN** the page shows, and the address stays `/r/<key>`

#### Scenario: Look at a route

- **WHEN** the user clicks the line of a track
- **THEN** the card shows, the address has no `/r/`, and the storage gets nothing

#### Scenario: Short link in the search

- **WHEN** the user pastes `https://trailroutine.com/r/<key>` in the search field
- **THEN** the list offers the import of this track

### Requirement: Upload at the press of the main button

The app SHALL store a route only after a press of the main button of the dialog «Share route». A look at a route, its card, its page and the open dialog SHALL send nothing to the storage. The app SHALL NOT store the same state again, also after a page reload.

#### Scenario: Nothing goes to the storage before the press

- **WHEN** the user opens the dialog «Share route», writes a description and closes the dialog
- **THEN** the storage gets no route and no picture

#### Scenario: Second share of the same route

- **WHEN** the user copies the link of a route two times without a change between them
- **THEN** the storage gets the route one time, and the two links are the same

#### Scenario: Route is too big

- **WHEN** the storage answers `413`
- **THEN** the notice `Error making link: track is too big` shows, and the dialog stays open

### Requirement: Link only after the storage

The link SHALL get out only after the storage has the route. A failure of the storage SHALL show `Error making link: …`, and the dialog SHALL stay open with its text and photos. When the share sheet fails, the button SHALL copy the link. When the clipboard is not available, a dialog SHALL show the link.

#### Scenario: Storage error

- **WHEN** the storage does not work and the user presses the main button of the dialog
- **THEN** `Error making link: …` shows, nothing is copied, and the dialog is open with the text of the user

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
