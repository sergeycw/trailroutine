# Design

## Context

The present look comes from the change `add-saved-routes-interface`. The bookmark had two actions: an empty one saved the route, a filled one opened the list. `Save` had two meanings: the bookmark kept a route in the account, and `Save` on the page of a route from a link kept it in the browser. The research [account-place](../../../research/account-place.md) has the steps, the other products and the flows B, C and D.

The rule of the owner: a clean interface, maximum space for the map, minimum text.

## Decisions

### One labelled place in the card (owner)

The place shows one state: `Save`, `Saved` or `Save changes`. The amber row repeated the state of the bookmark and took one line of the card.

`Saved` is text with a check mark and not a button (default of the coordinator). The way to the saved routes is in the header of the list, so one place has one action.

### Only `Save changes` is solid (agent)

`Save` has a light fill. Most people have no account, and `Edit` is the main action of the card. After an edit the account has an old line, so `Save changes` is solid. A light fill, and not plain text as in the mock-up, shows that `Save` is a button.

### No automatic save (owner)

A person tries variants of a line. An automatic save would replace the saved route with each of them.

### `Save as new route` is in the menus (owner)

It shows only for a route with edits: without an edit it is the same as `Duplicate`. Cost: a person sees `Save changes` first and can replace a route by mistake. The undo of the edit and one more save bring the old line back.

### The menu of a row can save too (agent)

A track of the list can have no card on the screen. The item says `Save to account`, because `Save as GPX` and `Save as KML` are in the same menu. The menu of the card does not have the item: the button is next to it.

### The account in the header of `Tracks` (owner)

`Sign in` or `Saved 5` is in the header, and the row under the list goes away. After `Sign in` the saved routes open: a person on a new device signs in to get them. Before, the empty list «On the map» showed.

Cost: `Sign in` is not visible while the panel is closed. The owner accepted it with flow A.

### `Add to tracks` on the page of a route (owner)

`Save` now always means the account. The notice after the close of the page has the same words: «Route not added», `Add`.

### «Only in this browser» only without an account (agent)

With an account, the bookmark in the row of a track shows that the account has it. Two texts about the storage in one panel were the reason for the first comment.

### A narrow phone (agent)

The service keeps 500 routes, so the number has at most three digits. At 390 px `Saved 128` fits when the header has no gaps and the entry has no icon. Below 390 px one button of 44 px has no room. There the eye is an item of `Tracks menu`, and nothing is lost. The word and the cross stay whole.

The buttons of the card get narrower paddings below 390 px: `Delete` went to a second line at 360 px.

A long name of a route gets shorter next to `Save changes`. A second line would take space from the map, and the list shows the full name.

## Risks

- We did not test the flow with people. The test is to ask two or three new persons to keep a route.
- When the browser refuses to store a pending save before the sign-in with Google, the app shows the saved routes and does not save. The track stays on the map with `Save`.
