# Design

## Context

A click past the lines cleared the selection. The agent selected this in the change `selected-track-card` (2026-12-14), as in map apps where the card is one place among many. Here the card has the actions of the route that the person works with, and an accidental click removed them. The track list had the same problem (`track-list-stays`).

## Decisions

### Only a person closes the card (owner, 2026-12-30)

The cross of the card and Escape close it, as for the track list. The rule is the same on a computer and on a phone.

Cost: on a phone the card keeps its place at the bottom of the map until a person presses the cross.

### Other effects of the click do not change

A click past the lines still ends an edit, and the track stays selected after it. A click on a group of places still moves the map closer.
