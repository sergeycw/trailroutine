## Context

Production on a 390×664 screen (the visible part of a page in a phone browser), 2026-12-17: the map circles are 36 px, the capsule buttons 34 px, the buttons of the editor row 28 px, the menu items and the layer rows 24 px, the cross of the profile 24 px. The column has ten buttons and ends at 425 px of 664.

The other points of the audit for this change are already done: the numbers of the profile fit in two lines (`profile-cleanup`), and the attribution collapses (`attribution-auto-collapse`).

## Decisions

### The layers stay in one tap

**[владелец]** The owner rejected the first variants, which moved the basemaps into the list of all layers: the layers must always be at hand. From three variants with the layers on the screen, the owner chose A: all six layer buttons at the top, Street View and the geolocation at the bottom right. The others were the same without Street View, and only the three basemaps with the list.

### No zoom buttons on a phone

**[владелец]** A part of variant A. Ten buttons of 44 px do not fit in the height, and a phone zooms with two fingers, with a double tap, and with a double tap and a drag. A tablet has the height, so it keeps the zoom buttons.

### By the pointer, not by the width

**[агент]** The size of a target depends on the finger, so the rule is `@media (pointer: coarse)`: an iPad is wide, and a narrow window of a computer has a mouse. Only the layout depends on the size of the window. A phone is a coarse pointer with a width below 640 px or a height up to 500 px (a phone on its side).

The size is the variable `--map-button`, and the column counts its height from it. The alternative was a second set of classes in each component; with it, the sizes of the app and of the MapLibre controls come apart.

### 44 px for menus and lists too

**[агент]** The rule «menu item and list row 24 px» (owner, 2026-10-29) stays for the mouse. For a finger the same items are 44 px: 24 px is less than a fingertip, and a wrong tap in the track menu deletes or reverses a track. One height for all menus and lists stays.

### Two lines in the editor

**[владелец]** On the sheet with variant A, the editor has two lines at the top. The panel is 100 px high in place of 52. The variant with the tools at the bottom of the screen had no place for them together with an open profile.

### The keyboard makes only the visual viewport smaller

**[агент]** In iOS Safari and in Chrome on Android, the page keeps its height under the keyboard, so the field stood behind it. `visualViewport` gives the visible part, and the field stays inside it. `interactive-widget=resizes-content` in the viewport tag would resize the map on each opening of the keyboard, and Safari does not have it.

## Risks

- The real keyboard was not checked on a device: the test sets the height of the visual viewport itself.
- A phone with a mouse reports a fine pointer and gets the small sizes of a computer.
