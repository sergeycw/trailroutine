# Design

## Context

The list closed on a press on the map to give the map its space back. This is right for a person who opens the list once. It is wrong for a person who compares tracks with the map: that person needs the checkboxes and the map at the same time.

## Decisions

### Only a person closes the list (owner)

The cross of the panel and the `Tracks` button close the list. The owner selected this from four variants on mock-ups. A pin button was not selected: it adds one more state and one more icon to learn.

The button that opened the list also closes it, but this is not clear without a sign. Thus the panel has a cross, and the button has the blue fill of a pressed button.

### Also on a phone (owner)

On a phone the list covers a large part of the map. The agent recommended to close it there on a touch of the map. The owner decided to keep it open: the behaviour is the same on all devices.

### The list hides while the map is the work surface

A line, a measurement and a track point need clicks on the map, and the list covers a part of it. The panel hides, but its state does not change, so it comes back after the work.

Cost: the row of another track is not available during an edit. A person ends the edit first.

### The card is under the list (owner)

Before this change the card was above the list. Then each selection moved the rows from under the pointer. Under the list, the card does not move them. A long list becomes shorter when the card shows, and its rows scroll, so both stay in the window.
