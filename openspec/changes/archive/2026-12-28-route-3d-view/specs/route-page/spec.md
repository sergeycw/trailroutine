# Delta: route-page

## ADDED Requirements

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
