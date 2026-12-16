# Design

## Context

«New track» puts a track in the list at once. Autosave, the map and the editor use it from the first click.

## Decisions

- **«Undo» in the notice, no question before the removal [агент].** The removal of a track from its card works this way (`undo-track-delete`). A question would slow down the frequent case, a line of two or three clicks.
- **The button is there only until the first edit ends [агент].** Later the same cross next to the check mark would look like «cancel my changes», but it would remove a finished track. «Delete» of the card removes a finished track.
- **The track stays in the list during the edit [агент].** A draft outside the list would need a second path for autosave, and a reload during the drawing would lose the line.
- **Escape does not discard [агент].** It ends the drawing and then the edit, as before. A key that the user presses to stop the drawing must not remove the line.

## Risks

- The row gets one more button. On a phone the name field becomes shorter; the change `phone-pass` reviews the full row.
