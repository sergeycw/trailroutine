# route-page Specification

## Purpose
The page of one route: its content and actions, its address, the upload of the route on the open of the page, the share button, and the compatibility with old links.

## Requirements

### Requirement: Page of a route

The app SHALL show one route on one page, for its author and for a person with its link. The page SHALL open:

- on a click on the line of a track that is not in editing, and on a click on a track name in the list;
- after the load of a file or of an address that gives one track;
- after a link to one route;
- after the end of an edit.

#### Scenario: Page from the map

- **WHEN** the map has the tracks A and B and the user clicks the line of B
- **THEN** the page of B shows and the line of B is highlighted

#### Scenario: Page from the list

- **WHEN** the user clicks the name of a track in the list
- **THEN** the page of that track shows, and the map shows the full line

#### Scenario: Page of one file

- **WHEN** the user opens one GPX file with one track
- **THEN** the page of that track shows

#### Scenario: Page after an edit

- **WHEN** the user draws a new track and presses «Finish editing»
- **THEN** the page of that track shows with its length

### Requirement: Map without a page

A load that gives several tracks SHALL NOT open the page; the tracks SHALL show on the map, and the track list SHALL open. The page SHALL NOT show while a line is in editing or track points are added. Tracks that the app restores from the last session SHALL NOT open the page.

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

### Requirement: Actions of the page

The page of an own route SHALL have the buttons `Edit`, `GPX`, the button of the link, the bookmark of the account and the menu `More`. The page of a received route SHALL have the bookmark `Save` in the place of `Edit`, and its menu SHALL have `Edit a copy`, which starts the edit of the line. After an edit, a change of the name or a save in the account, the route SHALL be an own route. `Delete` SHALL be the last item of the menu; it SHALL remove the track, open the map and show «Undo».

#### Scenario: Received route

- **WHEN** a person opens a link to one route
- **THEN** the page has `Save` and no `Edit`, and the description has no field

#### Scenario: Edit a copy

- **WHEN** the person selects `Edit a copy` and moves a point of the line
- **THEN** the page after «Finish editing» has `Edit` and a new address, and the first link opens the first line

#### Scenario: Delete from the page

- **WHEN** the user selects `Delete` on the page and then presses «Undo»
- **THEN** the map shows without the page, and the track is on the map again

### Requirement: Description on the page

The author SHALL write the description on the page: a press of «Add a description» or of the text SHALL open a field with `Cancel` and `Save` (2000 characters at most). `Cancel` and Escape SHALL keep the previous text. When the author leaves the page with an open field, the app SHALL save the text. The description SHALL show as plain text with its line breaks. The track SHALL keep it after a page reload.

#### Scenario: Write a description

- **WHEN** the author presses «Add a description», writes a text and presses `Save`
- **THEN** the page shows the text, and the address changes

#### Scenario: Cancel a description

- **WHEN** the author changes the text and presses `Cancel`
- **THEN** the page shows the previous text, and the address stays

#### Scenario: Open field on leave

- **WHEN** the author writes a text and presses the back arrow without `Save`
- **THEN** the track keeps the text

#### Scenario: HTML in a description

- **WHEN** the description has the text `<b>steep</b>`
- **THEN** the page shows this text as it is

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

### Requirement: Choice of photos on the page

The photos that the app found SHALL NOT be in the link and SHALL NOT change the address. The author SHALL remove a photo in the photo viewer; after this, the link SHALL hold the photos that are left, and the notice «Photo removed» SHALL have `Undo`. When the author removed all photos, the page SHALL have no photo block, also for the receiver. A change of the line SHALL delete the choice of the author.

#### Scenario: Found photos do not change the link

- **WHEN** the page finds five photos
- **THEN** the page shows them, and the address and the stored route have no change

#### Scenario: Author removes a photo

- **WHEN** the author removes one of five photos
- **THEN** the address changes, and the new link shows the four other photos

#### Scenario: Author removes all photos

- **WHEN** the author removes each photo and a person opens the new link
- **THEN** the page has no photo block, and the app sends no request to Wikimedia Commons

#### Scenario: Line changed after the choice

- **WHEN** the author changes the line of a route with chosen photos
- **THEN** the page looks for photos again

### Requirement: 3D view of a route

The page of a route with fewer than three photos SHALL show one 3D view: a still picture of the terrain with satellite imagery and the whole line in the color of the route. The view SHALL stand in the place of the photos, or after them when the page has one or two. The view SHALL have a text alternative with the name of the route, and the sources of the imagery and of the relief SHALL be visible on it.

#### Scenario: Route without photos

- **WHEN** a person opens the page of a mountain route, and the search finds no photos
- **THEN** the page shows a 3D view of the route in the place of the photos

#### Scenario: Route with one found photo

- **WHEN** the search finds one photo
- **THEN** the page shows the photo and the 3D view after it

#### Scenario: Route with two photos

- **WHEN** the author left two photos on the page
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

- **WHEN** the author changes the color of the route some minutes after the page opened
- **THEN** the view gets the new color

#### Scenario: Line changes during the drawing

- **WHEN** the author reverses the route before the view is ready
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

### Requirement: Address of the page

While the page is open, the address SHALL be `/r/<key>`, where the key belongs to the present state of the route. A change of the line, of the points, of the name, of the color, of the description or of the photo choice SHALL replace the address when the change ends, and the previous link SHALL keep the previous state. The app SHALL NOT change the address for each step of an edit. The search field SHALL recognise `/r/<key>` as a link to a track.

#### Scenario: Address of an own route

- **WHEN** the user opens the page of a track
- **THEN** the address is `/r/<key>` before the storage answers

#### Scenario: New name

- **WHEN** the author renames the route on its page
- **THEN** the address has another key, the previous link opens the previous name, and one Back returns to the map

#### Scenario: Short link in the search

- **WHEN** the user pastes `https://trailroutine.com/r/<key>` in the search field
- **THEN** the list offers the import of this track

### Requirement: Way back to the map

The back arrow of the page, Escape and Back of the browser SHALL return to the map with the position that it had before the page. Forward SHALL open the page again. When the app started on the page, the back arrow SHALL show the map with the route. A layer that the person selected on the page SHALL stay.

#### Scenario: Back to the map

- **WHEN** the user opens the page of a track from the map and presses Back of the browser
- **THEN** the map has its previous position, and no page shows

#### Scenario: Forward to the page

- **WHEN** the user presses Forward after that
- **THEN** the page of the same track shows, and the list has no second copy

#### Scenario: Back arrow after a link

- **WHEN** a person opens a link to a route and presses the back arrow
- **THEN** the map shows with the route, the address has `m=` and no `/r/`

#### Scenario: Escape closes the page

- **WHEN** the page shows, no menu and no dialog is open, and the person presses Escape
- **THEN** the map shows without the page

### Requirement: Page after a reload

The address `/r/<key>` of a route that is in the track list SHALL open that track and SHALL NOT add a copy.

#### Scenario: Reload of an own page

- **WHEN** the author reloads the page of a route
- **THEN** the page has `Edit`, and the track list has one track

#### Scenario: Link opened two times

- **WHEN** a person opens the same link to one route two times
- **THEN** the track list has this route one time

### Requirement: Upload of the route

The app SHALL store the route when its page opens and after a change of the route, without a press of the button of the link. The app SHALL NOT store the same state again. While the storage does not have the route, the page SHALL say «The link does not work yet» with `Try again`. Without a connection the upload SHALL start when the connection returns. A route larger than the limit of the storage SHALL show «The route is too big for a link».

#### Scenario: Upload on open

- **WHEN** the user opens the page of a track, and the storage answers `200`
- **THEN** the storage has the route, and the page shows no message about the link

#### Scenario: Page opened again

- **WHEN** the user opens the page of the same track again, also after a page reload
- **THEN** the app sends no second upload

#### Scenario: Storage does not answer

- **WHEN** the storage answers with an error, and the user presses `Try again` after the storage works
- **THEN** the page shows «The link does not work yet», and after the press the message goes away

#### Scenario: Connection returns

- **WHEN** the page opens without a connection and the connection returns
- **THEN** the app stores the route without a press

#### Scenario: Route is too big

- **WHEN** the storage answers `413`
- **THEN** the page shows «The route is too big for a link» without `Try again`

### Requirement: Share button

The button of the link SHALL be the only way to send the link of one route on the map. When the primary pointer is a finger and the browser has a share sheet, its name SHALL be «Share», and it SHALL open the sheet. Otherwise its name SHALL be «Copy link», and one press SHALL copy the address of the page and show «Link copied».

#### Scenario: Copy the link

- **WHEN** the user presses «Copy link» on a computer
- **THEN** the clipboard has `<origin>/r/<key>`, the notice «Link copied» shows, and no share sheet opens

#### Scenario: Share sheet

- **WHEN** the browser of a phone has a share sheet and the user presses «Share»
- **THEN** the sheet opens with the name of the route and `<origin>/r/<key>`, and a closed sheet shows no error

### Requirement: Link after the storage

The link SHALL get out only after the storage has the route. A failure of the storage SHALL show `Error making link: …`. When the share sheet fails, the button SHALL copy the link. When the clipboard is not available, a dialog SHALL show the link.

#### Scenario: Storage error on Share

- **WHEN** the storage does not work and the user presses the button of the link
- **THEN** `Error making link: …` shows, and nothing is copied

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
- **THEN** the page of the route shows, the address is `/r/<md5 of the string>`, and the app stores the string under this key

#### Scenario: Same key as before

- **WHEN** the app stores a route that the previous version stored
- **THEN** the string and the key are the same

#### Scenario: New string in the previous version

- **WHEN** a reader that does not know the new field reads the string of a route without photos
- **THEN** it reads the name, the line and the description without an error

#### Scenario: Page of a track that the previous version saved

- **WHEN** the autosave has tracks that the previous version wrote
- **THEN** the tracks open as before, and a track gets its address when its page opens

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
