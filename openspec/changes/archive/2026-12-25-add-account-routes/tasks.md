# Tasks

## 1. Deploy

- [x] 1.1 Remove `routes` from `workers/account/wrangler.toml`; correct the comment in `deploy-pages.yml` and `docs/architecture/ci-cd.md`.

## 2. Service

- [x] 2.1 Add the migration `0002`: `closedAt`, `country`, `lastVisitOn` and the table `route`.
- [x] 2.2 Replace the deletion with the closing of the account, refuse a sign-in to a closed account; tests for the scenarios of `sign-in` in `check-account.yml`.
- [x] 2.3 Add the statistics and the keyed hash in the table of request rates, with tests.
- [x] 2.4 Add the operations of routes with their limits; tests for the scenarios of `saved-routes`.

## 3. Documents

- [x] 3.1 Update `docs/architecture/`, `AGENTS.md`, `openspec/research/my-routes.md` and `openspec/backlog.md`.

## 4. Check before merge

- [x] 4.1 One independent security check of the service; fix the findings.
