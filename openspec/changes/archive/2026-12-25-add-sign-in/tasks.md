# Tasks

## 1. Service

- [x] 1.1 Add `workers/account`: the Better Auth options, the D1 migration, the layer with the list of operations, `Origin`, bodies and answers.
- [x] 1.2 Add the email with the code, the limits on emails and the daily cleanup.
- [x] 1.3 Add the tests in `workerd` for the scenarios of `sign-in`, without network, and the workflow `check-account.yml`.

## 2. Deploy

- [x] 2.1 Add the job `account` behind `ACCOUNT_DEPLOY` to `deploy-pages.yml`, the live check to `prod-check`, the directory to `dependabot.yml`.
- [x] 2.2 Add `accountUrl` to `web/src/config.ts`; the web checks stay green.
- [x] 2.3 Create the D1 database and put its id into `wrangler.toml`.

## 3. Documents

- [x] 3.1 Update `docs/architecture/`, `AGENTS.md`, `README.md` and `openspec/backlog.md`.

## 4. Check before merge

- [x] 4.1 One independent security check of the service; fix the serious findings.
