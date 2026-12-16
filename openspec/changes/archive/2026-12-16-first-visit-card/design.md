# Design

## Context

A visitor without saved data gets an OpenFreeMap map, the top bar (search, `Tracks`, `New track`, the ruler) and the column of map controls. All buttons are icons without labels (`layout-three-zones`). The owner accepted the report of the audit on 2026-12-14: a card for the first visit, a quiet wordmark, a hint in lines.

## Decisions

- **One card, not a tour [владелец].** The card has one text and no steps to click through. It shows one time.
- **A first visit is a browser without any key `nakarte-web:*` in `localStorage` [агент].** The app writes the layer settings at each start, so the second visit has a key. Users of before have it too, and they do not see the card. A key of its own would need a rule for these users. The data of the old address arrive before the first render (`move-in.ts`), so a moved user has keys as well.
- **No card with a track in the address [агент].** The visitor came to see the track, and its card is at the same place.
- **A press, a key, a drop close the card; a wheel zoom does not [агент].** The report says «any action». The wheel is the usual first move on a map, and the card would go away before the visitor reads it.
- **The card has `open a file` [агент].** A phone has no drag and drop, so the text about a drop alone is of no use there.
- **The name is inside the search capsule [агент].** Text on the map without glass is not readable on a satellite layer, and one more capsule takes map space. On a phone the field shows about 13 characters, so the name is only in the first visit card.
- **One file input in the top bar [агент].** The hint and the card go away while the file dialog is open (the window loses the focus), and an input inside them would not deliver the files.

- **The hint panel starts at the left edge of the capsule [агент].** The name moves the field to the right, and a panel at the field would end outside the route zone.

## Risks

- A visitor who comes first by a track link never sees the card: the second visit has the keys. The hint of the search bar has the same file button.
- A visitor who cleans the browser data sees the card again.
