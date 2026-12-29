## Context

The menu «Save track» came to the editor row in `editor-row-cleanup`, when a person had to leave the editor to find the download. Now each edit ends on the page of the route, which has `GPX` and the menu item `KML`.

`systemShareSheet()` gave the share sheet of each browser that has `navigator.share`. Browsers on a computer have it too, for example Safari.

The owner also decided (2026-12-29) that the page stays only for shared links and that a small card of the track returns after an edit. That is a separate change. This change must not stand in its way.

## Goals / Non-Goals

**Goals:** a calm editor row; a button of the link that says what it does.

**Non-Goals:** the layout of the route page; what opens after an edit; the format of the links; the storage.

## Decisions

- **No download during an edit.** [владелец] The space of the button goes to the name and the numbers of the track. «Finish editing» and `Escape` lead to `GPX` for a new track and for a track that existed before. A track with less than two points and without track points does not stay after the edit, so there is nothing to download.
- **The row on a computer is 34rem and grows with its content.** [агент] At 30rem the time was cut (`~4 h …`). A row that only grows from 30rem moved Undo by 11 to 30 px at each click, because the numbers go away while a leg waits for the router. 34rem has room for `124.5 km · ↑ 10712 m · ~48 h 40 min`. The ruler stays at 30rem.
- **`TrackExportItems.tsx` stays.** [агент] The track menu of the list uses it, and the card of the track will need it.
- **The device selects the action: `(pointer: coarse)` and `navigator.share`.** [владелец] The app uses the same media query for the sizes for a finger. The alternative, the width of the window, is wrong for a narrow window on a computer. A tablet with a finger shares.
- **The rule is in the controller, not in a component.** [агент] `share()`, `shareName` and `sharesBySheet` of `route-page/controller.ts` take any track. The page and the list of saved routes use them, and the card can use them through `useRoutePage()`. The app reads the device one time, at the start, so the name and the action are always equal. A tablet that gets a mouse later changes after a reload.
- **The menu item of a saved route has the same name as the button.** [агент] It uses the same action. The name «Share» there would keep the problem that the owner reported.

## Risks / Trade-offs

- [On a computer the copy waits for the card of the link, up to 6 s, when the user presses the button immediately after the page opens] → the wait existed before for browsers without a share sheet; now all browsers on a computer have it. The notice comes after the wait. The change does not make it shorter.
- [The share sheet fails on a phone] → the link goes to the clipboard, as before.
