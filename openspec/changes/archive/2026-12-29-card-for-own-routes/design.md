# Design

## Context

The change `route-page` gave each route one place: a page with an address. It replaced the track card and the dialog «Share route…». The page of an own route covers up to 440 px of the map on a computer and 62 % of the window on a phone, and the user opens many routes in a row to compare them. The change `floating-route-panel` made the page lighter, but not smaller.

## Goals / Non-Goals

**Goals:**

- The map keeps its room while the user looks at own routes.
- One way to send a route.
- Nothing goes to the server until the user asks for a link.
- No loss: old links, tracks in IndexedDB, saved routes, Back and Forward.

**Non-Goals:**

- The look of the page (change `floating-route-panel`).
- Own photos of the author.
- A new format of a link or a new version of the autosave record.

## Decisions

### Card, not a smaller page [owner]

The card is close to the card that the project had before `route-page`. On a computer it is under the search row, above the list. On a phone it is at the bottom of the map with one row of buttons, because the list and the search have the top. The words stay without icons there: six buttons of 44 px do not fit with icons in 366 px. Another option was a line without buttons and a menu; the owner chose the buttons.

### Share is a dialog [owner]

The author can write a description and wait for the photos before the link gets out. The button of the card is `Share`, because it opens a dialog and copies nothing. The main button never waits for the search of photos: found photos are not in the link, the page of the receiver finds them again. It waits only for the storage and, for a copy, for the picture for messengers (6 seconds at most, as before). The system sheet does not wait for the picture: a browser permits the sheet only for a short time after a press.

The search and the picture start when the dialog opens, and the picture stays in memory. The first upload is at the press.

### A received route is outside of the list until `Save` [owner]

The route is a normal track of the store with the mark `received`. The map, the profile and the page show it with no second code path. `keptTracks` leaves it out, so the list, the autosave, links to several tracks and the support form do not see it. Another option was a separate field of the store. It would need a second path in each layer of the map.

The end of the page without `Save` removes the track and shows «Route not saved» with `Save`. A reload keeps the address, so the page shows again. The page of a phone and a computer behave in the same way.

`Save` does not need an account. The bookmark in the card stays the way to the account.

### Own link shows the card [coordinator, easy to change]

When the list has a track with the key of the link, the app selects this track. The author checks the link most often, and a second copy is confusing. The cost: the author does not see the page of the receiver. The rule is one condition in `controller.ts`.

### `Route page` for a saved route with a text or photos [coordinator, easy to change]

After `Save` the card has no description and no photos. The item `Route page` in `More` opens the page to read them. An own route has no such item: the owner said that the page is only for links. The mark is `fromLink` of the track. Tracks of the previous version do not have it, so they are own tracks.

### Old short keys stay as they are [agent]

A link of the first years has a key that is not the md5 of its string. The page keeps the key of the link and stores nothing. Before, the app stored a second copy under the md5.

### Numbers without the time [agent]

The card shows the length, the ascent and the descent, as in the mock-up. The time and the activity are on the page and in the editor.

### A link stays in the address during its request [agent]

The app removed `nktl=` and the other track parameters before the request. A reload before the answer lost the link. An own list no longer hides this, because a received route is not in the list before `Save`. Now `state/sync.ts` holds the parameters in the address until the data is there, as the spec `tracks` says («После загрузки»). Without `m=` in the link the held address has no `m=`: the map still goes to the route after a reload.

Rejected: open `#nktl=<key>` through the code of `/r/<key>`. A link with a dead key then shows an empty page and not the map with the message, and old links must not change.

## Risks / Trade-offs

- [A person closes the page and loses the route] → the notice has `Save`, and the link still works.
- [Text in the dialog is lost after `Cancel`] → `Cancel` and Escape mean «drop», as in other dialogs; a failed upload keeps the dialog and the text.
- [The system sheet opens too late after a slow upload, and the browser refuses it] → the button copies the link, and the toast says so.
- [Links that people already have to the page of an own route] → the page shows for other people as before, the author sees the card.
- [A messenger asks for the picture before the browser sent it] → possible only after the system sheet; the title and the numbers show without the picture, as before.
- [The receiver sees photos that the author did not see] → the rule of `route-page` stays: the link holds photos only after the author removed one, and the page of the receiver makes its own search. In a check with the real Wikimedia Commons the two searches gave different photos. To put the shown photos in the link is a separate decision of the owner.
