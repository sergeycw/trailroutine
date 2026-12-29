## MODIFIED Requirements

### Requirement: Place of the page

On a wide window the page SHALL be a floating panel at the left, 440 px wide at most, with a gap to the edges of the window. Its height SHALL follow its content up to the height of the window. When the content does not fit, it SHALL scroll, and the row of buttons SHALL stay in place. The map with its controls SHALL stay to the right of the panel. The map SHALL show the full route in the part that the page does not cover. The attribution and the scale of the map SHALL stay visible.

#### Scenario: Route next to the page

- **WHEN** the page opens on a wide window
- **THEN** the full line is on the map to the right of the page, and the scale and the attribution are to the right of the page

#### Scenario: Low window

- **WHEN** the content of the page is higher than a wide window
- **THEN** the page keeps a gap to the top and to the bottom of the window, and the buttons stay in place while the content scrolls

## ADDED Requirements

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
