# Design

## Context

A click on a line went from `MapEditor.onClick` to `editing.start`: the only state of a track on the map was «in editing». The length of a track was in the list row and in the editor row. The profile button under the map shows only for the track in editing or for an open profile. The ascent comes only from the elevation API through the profile controller. The autosave writes the tracks to IndexedDB on each change of the store and warns only when a write fails.

## Decisions

- **A click on a line selects, «Edit» starts the edit [владелец 2026-12-14].** The store gets `selected: { trackId, segment }`. `segment` is the segment under the click, so «Edit» of the card starts the edit of that segment. `editing.edit(trackId, segment)` falls back to the first segment with a line, and to a new segment for a track with points only.
- **What clears the selection [агент].** A click on the map past the lines, the key Escape without an edit and the button «Close» of the card. A second click on the selected line changes nothing. A hidden or removed track is not selected (the store clears it in `updateTrack` and `removeTracks`).
- **A click during an edit [агент].** A line of another track: the edit ends and that track is selected. Another segment of the edited track: the edit moves to that segment, as before. The user who edits a track with gaps stays in the editor.
- **A right click and a long press on a line of a track at rest select the track and open no menu [агент].** The line menu has only tools of the editor (Cut, Shortcut, Reverse). To open it, the app started an edit; that is the same accident as the click. The menu of the empty map is the change `map-context-menu`.
- **The card is under the top bar, also with the list open [агент].** The audit shows it at the place of the editor row. While a line is in editing or points are added, their panel replaces the top bar and the card does not show.
- **A loaded track is selected [агент].** `load()` of `actions.ts` selects the first added visible track: a link, a file and a search result go through it. Tracks from the autosave are not selected: a return visit starts with a clean map.
- **The map fits the tracks of a file [агент].** A link already did this. A dropped file far from the view gave a row in a closed list and nothing on the map. No fit while a line is in editing: the view must not jump under the cursor.
- **The track stays selected after the end of an edit [агент].** `editing.stop` selects the finished track. An empty new track is removed, and `removeTracks` clears the selection.
- **The ascent and the descent come from the elevation API [агент].** They are the numbers of the profile panel (`profileStats`), so the card and the profile agree. `controller.stats(segments)` shares one request with a whole-track profile: a `WeakMap` by the segments array holds the answer, a failed request leaves the cache. While a leg waits for the router there is no request. Without an answer the card shows the length only, with no error text. The change `live-route-stats` adds the numbers of the router.
- **«Saved in this browser» shows only when it is true [агент].** The store flag `tracksSaved` is set when the autosave restored the list and no write failed. The list footer hides the text while the card shows it: one copy on the screen.
- **The glow of the selected line is a layer under the casing [агент].** `tracks-selected`: the track color, width 16 px, opacity 0.4. Only the lines of the selected track get the property `selected`, so the layer filter stays a plain comparison. No glow while the track is in editing: the editor draws it.
- **The color of the card is a mark, not a picker [агент].** The palette is in the list row and in the editor row. Two pickers of one track on the screen had the same accessible name.

## Risks

- One more elevation request for each selected track. The service allows 60 requests in 60 s for an address; a selection is a user action, and a repeated selection of the same track comes from the cache.
- A user who learned «click to edit» needs one more click. The card puts «Edit» first, in the primary color.
- The pointer cursor and the highlight on hover over a track at rest are in the change `chrome-polish`.
