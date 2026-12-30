# Tasks

## 1. Service

- [x] 1.1 Add the migration `0003` with the tables `eventCount` and `accountEvent`.
- [x] 1.2 Add `POST /statistics` and `POST /statistics/account` with the closed list, the body limit and the counter `STATISTICS_LIMITER`; tests for the scenarios of `usage-statistics` in `check-account.yml`.
- [x] 1.3 Delete old rows of `accountEvent` in the daily cleanup, with a test.
- [x] 1.4 Add the report `statistics.js`, with a test of its queries on a local database.

## 2. App

- [x] 2.1 Add `web/src/statistics/`: the list, the memory of the day, the two requests, the switch; unit tests in `check-web.yml`.
- [x] 2.2 Count each action at the moment of its success; browser tests for each event.
- [x] 2.3 Check the addresses, the cookies and the switch on the build; `e2e/statistics.spec.ts`.
- [x] 2.4 Compare the two lists of events in a test, and add the files of the service to the key of the web tests.

## 3. Documents

- [x] 3.1 Rewrite `web/privacy.html` for both levels.
- [x] 3.2 Update `docs/architecture/` and `AGENTS.md`.
