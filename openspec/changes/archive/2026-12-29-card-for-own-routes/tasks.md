# Tasks

`check-web.yml` runs all these tests.

## 1. Model and logic

- [x] 1.1 Add `fromLink` and the received state of a track; keep received tracks out of the list, links and the autosave (`tracks/model.ts`, `autosave/saved.ts`). Test: `autosave/saved.test.ts`.
- [x] 1.2 Rewrite `route-page/controller.ts`: received routes, `Save`, «Route not saved», own link, reload, Back and Forward, the session of the dialog. Test: `route-page/controller.test.ts`.
- [x] 1.3 Make `upload.ts` store a route only on a call from the dialog, one time for each key. Tests: «Look at a route», «Nothing goes to the storage before the press», «Second share of the same route», «Route is too big».

## 2. Interface

- [x] 2.1 Add `tracks/TrackCard.tsx` and `account/SaveInCard.tsx`. Tests: `TrackCard.browser.test.tsx`, the browser tests of `src/account`.
- [x] 2.2 Add `ShareRouteDialog.tsx` and `PhotoChoice.tsx`; the card, the menu of a row and the menu of a saved route open the dialog. Tests: `ShareRouteDialog.browser.test.tsx`, `SavedRoutes.browser.test.tsx`.
- [x] 2.3 Leave `Save`, `GPX` and close on the page; make the description and the photos read only. Tests: `RoutePage.browser.test.tsx`, `RoutePageLink.browser.test.tsx`, `RoutePagePlace.browser.test.tsx`, `RoutePhotos.browser.test.tsx`.
- [x] 2.4 Keep the room of the card free when the map fits a track on a phone (`fitPadding`). Tests: «Card on a phone», `Search.browser.test.tsx` «Результат с границами».

## 3. End to end and texts

- [x] 3.1 Change the e2e files to the card and the dialog, and run them in Chromium (`e2e/tracks.spec.ts`, `account.spec.ts`, `phone.spec.ts`, `clone-monitoring.spec.ts`, `line-tools.spec.ts`).
- [x] 3.2 Correct `web/privacy.html`. Test: `e2e/account.spec.ts`.
- [x] 3.3 Correct `AGENTS.md`, `docs/architecture/` and `openspec/backlog.md`.
- [x] 3.4 Compare screenshots at 1440×900 and 390×844 with the mock-ups.
- [x] 3.5 Run the type check, Biome and `openspec validate --all --strict`.
