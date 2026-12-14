# Design

## Context

`actions.remove`, `removeAll` and `removeHidden` call `removeTracks` of the store. The autosave follows the store, so the removal is in IndexedDB at once. Notices are Base UI toasts: `notify(title, type)` in `App.tsx`. The toast component already renders an action button, and no notice used it.

## Decisions

- **«Undo» in a notice, not a confirmation dialog [агент].** The audit asks for the toast. A dialog slows each removal down, and users confirm it without a read. The notice does not stop the next action.
- **The notice stays 7 s [агент].** The audit asks for 6 to 8 s; the default of the toasts is 5 s. `notify` gets a third argument, the action, and a notice with an action gets the longer timeout. Base UI does not close a toast on its action button, so the handler closes it.
- **One mechanism for all three removals [агент].** «Delete hidden tracks» is not in the audit, but it removes several tracks with one click, as «Delete all tracks» does.
- **The restored track is the same object at its old index [агент].** The store action `restoreTracks` inserts each track at the index that it had, from the lowest index, and skips an id that is in the list. The id, the color and the segment arrays stay, so a line editor that still lives finds its segment again and keeps the history (`editing.ts` finds a segment by its point array).
- **A pending leg of a restored track becomes unrouted [агент].** The editor of a removed track is discarded when its response comes, or at once if the track was in editing. Then no response comes for the leg, and it would wait forever. `settledRoute` does the same for a copy of a track. If the editor still lives, its response overwrites the leg.
- **A removal of an empty new track at the end of an edit shows no notice [агент].** The editor removes it itself (`cleanUp` in `editing.ts`); the user did not ask for a removal.
- **The removal items are red, «Delete all tracks» is the last [агент].** The variant `destructive` of the menu item already exists in `dropdown-menu.tsx`.

## Risks

- After the notice closes, the removal is final: the app keeps no trash. The change `selected-track-card` of the audit adds the text that the tracks are saved only in this browser.
