# Design

## Context

The string of a link has an optional list of photos (file name, place, author, licence). Before this change, the app filled it only after the author removed a photo. The reason was the address of the page: it came from the string, and found photos changed the address each time. Since the change `card-for-own-routes`, an own route has no page and no address, so this reason is gone.

## Decisions

### Photos go to the link and not to the route

The dialog gives the found photos to the controller apart from the choice of the author. The controller adds them only to the string that it uploads. The route keeps the key of this link, so the link opens the card of the own route and does not make a copy.

Alternative: keep the photos in the route, as after a removed photo. Then a route of the account gets «Unsaved changes» after each link, although the author changed nothing.

Cost: after a reload of the app the photos come from a new search, and a second link can have other photos and a new key. The first link then loads the route as a received route. A removed photo does not have this problem, because that choice stays with the route.

### Only a complete search

While the search runs, the dialog shows a part of the photos. If the link held this part, the receiver would never see the other photos. Thus an early link has no photos, and the page looks for all of them. A search without photos also gives a link without photos: a later search can find new ones.

### A route saved from a link

Such a route goes on with its first link while nobody changes it. A new key would make a copy of the route when this person opens the first link again.

### Text about the browser

The footer of the track list is the only place of «Only in this browser». The list is the place where a person looks for all tracks, and the text is about all of them.
