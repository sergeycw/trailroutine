## 1. Data without an interface

- [x] 1.1 `web/src/account/api.ts`: client of the service with error codes; unit tests
- [x] 1.2 `web/src/account/saved-route.ts`: string of a track, body of a save, outline; unit tests
- [x] 1.3 `Track.saved` in the model, the store and the record of the autosave; unit tests
- [x] 1.4 `web/src/account/return.ts`: marker of the Google sign-in, start of the app after the return; unit tests
- [x] 1.5 `web/src/account/controller.ts`: session, saves, list, rename, delete with `Undo`, sign-out, closing; unit tests

## 2. Interface

- [x] 2.1 Sign-in window, window of a closed account, confirmation of the closing
- [x] 2.2 Bookmark and rows of the track card, text «Only in this browser»
- [x] 2.3 `Tracks` panel: label, account row, list of the saved routes, menus
- [x] 2.4 `App.tsx`, `main.tsx`: controller, return from Google, support form from outside
- [x] 2.5 Privacy page in the build

## 3. Error reports

- [x] 3.1 `web/src/errors/scrub.ts`: no email and no user; unit test

## 4. Tests in CI (`check-web.yml`)

- [x] 4.1 Browser tests of the scenarios of `account-interface` and `tracks` with a stub of the service
- [x] 4.2 e2e: work without a sign-in, code, Google return, Privacy page
- [x] 4.3 Update the tests with the old text «Saved in this browser»

## 5. Check and documents

- [x] 5.1 Screenshots on a phone and on a desktop against the mockups
- [x] 5.2 `AGENTS.md`, `docs/architecture/`, `openspec/research/my-routes.md`, `openspec/backlog.md`
- [x] 5.3 `openspec validate --all --strict`, Biome, type check, unit, browser and e2e tests
