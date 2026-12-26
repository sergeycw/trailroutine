# Delta for map-layers

## ADDED Requirements

### Requirement: Pinned overlays

These overlays SHALL have a pin in their row of `All layers`: Mountain shade, Contour lines, Google Hybrid, Waymarked
Hiking Trails, Waymarked Cycling Trails and OpenStreetMap GPS traces. Heatmaps, overlays of one country and custom
overlays SHALL NOT have a pin.

#### Scenario: Overlays without a pin

- **WHEN** the user opens `All layers` with a custom overlay and finds «Norway topo» with the search
- **THEN** the heatmap, the custom overlay and «Norway topo» have no pin

### Requirement: Buttons of the pinned overlays

A pinned overlay SHALL be an icon button in the column, after the heatmap button and before dated imagery, in the order
of `All layers`. A press of the button SHALL turn the overlay on or off. A pin SHALL NOT turn the overlay on, and the
removal of a pin SHALL NOT turn it off.

#### Scenario: Pin an overlay

- **WHEN** the user presses the pin of «Mountain shade» in `All layers`, closes the list and presses the new button
- **THEN** the button is between the heatmap and «Satellite by date»; the overlay is not on the map before the press of
  the button and is on the map after it; one more press removes the overlay

#### Scenario: Unpin an overlay on the map

- **WHEN** «Mountain shade» is pinned and on the map, and the user presses its pin
- **THEN** the button goes away, and the overlay stays on the map

### Requirement: Overlay pins in the settings

By default, no overlay SHALL be pinned. The pins SHALL survive a reload of the page. A pinned overlay SHALL always be in
`All layers`, and `Configure layers` SHALL NOT have a check box for it.

#### Scenario: Overlay pins after a reload

- **WHEN** the user pins «Waymarked Hiking Trails», which is hidden in the list by default, and reloads the page
- **THEN** the button is in the column, the overlay is in `All layers`, and `Configure layers` has no check box for it

### Requirement: Overlay pin limit

There SHALL be at most 2 pinned overlays; there is no minimum. At the limit the pin SHALL NOT act, and SHALL tell the
reason «2 pins at most» in its label and, on a press, in a toast.

#### Scenario: Overlay pin limit

- **WHEN** the user pins «Contour lines» and «Mountain shade», presses the pin of «Waymarked Hiking Trails», pins a
  basemap and then removes both pins
- **THEN** «Waymarked Hiking Trails» does not get a button and the toast says «2 pins at most»; the basemap gets a
  circle; after the removal the column has no overlay buttons but the heatmap

## MODIFIED Requirements

### Requirement: Pin limits

There SHALL be at least 1 and at most 4 pinned basemaps. The pinned overlays have their own limit («Overlay pin limit»). At a limit the pin SHALL NOT act, and SHALL tell the reason «4 pins at most» or «1 pin at least» in its label and, on a press, in a toast. Dated imagery and custom basemaps SHALL NOT have a pin.

#### Scenario: Pin limits

- **WHEN** the user pins «OpenTopoMap», presses the pin of «Yandex map», unpins all circles but OpenFreeMap Outdoor and presses its pin
- **THEN** Yandex map does not become a circle and the toast says «4 pins at most»; OpenFreeMap Outdoor stays the only circle; «Satellite by date» has no pin
