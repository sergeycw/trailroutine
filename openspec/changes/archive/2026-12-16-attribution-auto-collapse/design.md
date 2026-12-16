# Design

## Context

`map-chrome` made the attribution an (i) button that is open at each visit and collapses on a map move by the user. The OSMF guideline (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) permits an automatic collapse after five seconds, and it does not ask to show the attribution again at each visit. It does not permit a start without a visible attribution for a new user.

## Decisions

- **5 seconds, not 3 [владелец].** Five seconds is the shortest time in the OSMF guideline.
- **The first visit is a browser without any key `nakarte-web:*` [агент].** This is the rule of the first visit card (`first-visit-card`), so no new key is necessary. Users of before have keys, and they saw the attribution at each earlier visit. A browser without storage is new at each visit: the attribution opens, because the app cannot know that the user saw it.
- **A visitor with a track link sees the open attribution too [агент].** The card is not for that visitor, but the attribution is.
- **The time starts at the `load` event of the map [агент].** A slow network must not use the five seconds on an empty map.
- **An action of the user on the (i) button or on the map stops the timer [агент].** While the pointer or the focus is in the attribution, the collapse waits, so a link does not go away under the pointer.
- **The collapse animates the measured size with the Web Animations API, 250 ms [агент].** The width is automatic, and CSS `interpolate-size` is not in all browsers. With `prefers-reduced-motion` there is no animation.
- **The app sets the class `maplibregl-compact` itself on later visits [агент].** MapLibre adds this class together with the open state when the first attribution text comes, and the attribution would open after the start.

## Risks

- EOX asks for a clearly visible credit for `S2`. On later visits it is behind the (i) button from the start. The owner did not decide on this credit yet (backlog, «Сопровождение» and the to-do about the EOX credit).
