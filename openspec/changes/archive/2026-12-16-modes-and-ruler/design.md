# Design

## Context

The ruler was «New track» with the name «Ruler» and distance marks. The map, the editor and the distance marks all draw tracks of the store.

## Decisions

- **The ruler is a temporary measurement, not a track of the list [владелец 2026-12-14].** It goes away on Escape or on the check mark. Only «Keep as track» puts it in the list.
- **The line of the ruler is a track of the store with the flag `temporary` [агент].** The editor, its history and the distance marks work without a copy of their code. The list, links, autosave and feedback take the tracks through `keptTracks`. The alternative, a separate store field, needs a second path through the editor and the map style.
- **The legs of the ruler are straight [агент].** Hiking became the default activity on 2026-12-14, so the ruler would show the length of a path, and the first measurement would wait for the engine start. The spec scenario asks for the distance between two places. The length of a path is the work of «New track».
- **The ruler has its own row [агент].** The row has the length, Undo, Redo, «Keep as track» and the check mark. A color, a name, a routing activity and «Share» have no use for a temporary line.
- **The first Escape ends the measurement [агент].** In the editor, the first Escape only ends drawing. The owner asked for a ruler that goes away on Escape. A click on the last point or Enter ends drawing and keeps the line on the map.
- **A click past the line does not end the measurement [агент].** In the editor it ends the edit, but there the track stays. Here the user would lose the line without a warning.
- **«Keep as track» ends the edit and opens the track card [агент].** The card shows that the track exists. The name comes from the places, as for «New track», because the list must not fill with tracks «Ruler».
- **In the Street View mode, a free click goes only to Street View [владелец, report].** The exceptions are the clicks that the editor uses: drawing, the choice of Join or Shortcut, a track point placement, and a waypoint of the edited line. A track point keeps its menu on a right click and on a long press.
- **Side by side from 1200 px, one height for both panels, `min(35dvh, 20rem)` [агент, width from the report].** The profile is on the left, because it can be open before the panorama and then keeps its start point. In a narrower window the stack stays.

## Risks

- A page reload loses a measurement. This is correct for a temporary line.
