# Design

## Context

The map menu (`MapMenu.tsx`) already opens at a waypoint, at a line and at a track point. `MapEditor` finds the target. When nothing is under the pointer, the menu of the browser opened.

## Decisions

- **The empty map is one more target of the same menu [агент].** A second menu would need its own rules for the long press and for the click that closes it.
- **Fewer items while a line is in edit [агент].** «Route from here» and «Measure from here» end the edit of the line. Next to the pointer that is an easy mistake, so the menu does not show them. With the ruler, «Add point here» goes away too: the line of the ruler is not a track.
- **The menu does not end the drawing [агент].** The user can put a water point and continue the line. The menu of a waypoint still ends the drawing, as before.
- **No menu while a tool waits for a click [агент].** Join, Shortcut and the point modes use the click.
- **«Add point here» puts the point in the track in edit, then in the selected track, else in a new track [агент].** The new track becomes selected, so the next points go to it. A question «which track?» would bring back the steps that the menu removes.
- **The name of a new track with only points is the near place or the date, and the word «points» [агент].** The format is the one of a route: «Omalo, points» next to «Omalo, 8.4 km».
- **The name field is not modal [агент].** Enter, the check button, a preset and a click outside save the name. Escape keeps the previous name. While the app adds points, the click outside also puts the next point: one click for each point. In other modes this click only closes the field, so it does not end the edit and does not clear the selection.
- **The field follows the point when the map moves, and stays in the visible part.** The rule is the one of the Join hint (`editor-hint-at-point`), the code is shared (`map/at-point.ts`). The field is above the panels of the app, because the track card can cover the point.
- **«Street View here» searches in 24 px, but not less than 50 m, and says when nothing is there [агент].** A click in the mode is silent, because the user sees the coverage. From the menu the user does not see it yet.
- **The menu does not take the focus back while the name field is open [агент].** Base UI returns the focus to the previous element when a menu closes. The field opens before that, so the typed name went to the map (`finalFocus` in `MapMenu.tsx`).

## Risks

- On a phone the screen keyboard can cover the field at a point in the lower part of the map. `phone-pass` reviews it.
- A finger that stays on the map longer than 500 ms during the drawing opens the menu and does not put a point.
