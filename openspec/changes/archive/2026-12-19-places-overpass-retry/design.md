# Design

## Context

Run 50462832637 of «places tiles»: Layercake gave 31 266 huts and 159 278 campsites, then overpass-api.de answered `502` in 0.7 s. On 2026-12-19 the other public instances answered a small query in 0.2 to 0.5 s.

## Decisions

- **Retry, then the next public instance.** [агент] A `502` that comes at once is a busy gateway, not a block: the same query from a Mac went through. The list is the public instances of the OpenStreetMap wiki that answered on 2026-12-19. All of them run the same data of OpenStreetMap.
- **Two tries and one minute.** [агент] Six tries at most: a busy instance often frees in a minute, and the build is one time a month.
- **The same User-Agent and query on each instance.** [агент] Each instance has its own usage policy; one query a month is inside each of them.

## Risks

- All instances are busy: the build stops, and the old file stays until a manual run or the next month.
