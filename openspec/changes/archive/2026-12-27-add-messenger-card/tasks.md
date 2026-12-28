# Tasks

## 1. Track storage

- [x] 1.1 `POST /card/{key}` in `workers/tracks` with the limits and the separate counter; tests in `workers/tracks/test/` (`check-tracks.yml`)

## 2. Function

- [x] 2.1 `functions/r/` with the tags, the picture and the rate counter; the binding `TRACKS`; tests in `workers/tiles/test/` (`check-tiles.yml`)
- [x] 2.2 Tags of the site and the common picture in `web/`; a unit test

## 3. Application

- [x] 3.1 `/r/<key>` opens the route (`main.tsx`), the search field recognises it; unit tests
- [x] 3.2 Links to one route are short; unit and browser tests
- [x] 3.3 `share-card`: texts, picture, upload, the wait of 6 s; unit tests and a browser test of the real drawing
- [x] 3.4 e2e: copy a link, open it in a new context (`check-web.yml`)

## 4. Finish

- [x] 4.1 `AGENTS.md`, `docs/architecture/`, `openspec/backlog.md`
- [x] 4.2 All checks: lint, typecheck, tests, build, e2e, `openspec validate --all --strict`
