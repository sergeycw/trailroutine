# Tasks

## 1. Workflows

- [x] 1.1 `web-tests.yml`: static checks, 4 shards of Vitest, 2 projects of e2e with 2 shards each
- [x] 1.2 `check-web.yml`: only on a pull request, the job `test` keeps its name for the ruleset and saves the mark
- [x] 1.3 `deploy-pages.yml`: search for the mark, the job `web-tests` without it, no tests in the job `pages`
- [x] 1.4 `prod-check.yml` and `scripts/prod-wait.sh`: wait for the published version
- [x] 1.5 One retry in CI in the configs of Vitest and Playwright, the badge in `README.md`

## 2. Checks and documents

- [x] 2.1 The key: equal on the merge commit of a pull request and on `master` after the merge, different when `web/` moved, an error when a path is missing (simulation in a clone)
- [x] 2.2 The filter of the mark: a fork, an expired artifact, a run without a repository and an empty id do not pass
- [x] 2.3 `prod-wait.sh` against production: the current version passes, an unknown version fails after the limit
- [x] 2.4 The retry works in the projects of Vitest with `CI=1` and does not work without it
- [x] 2.5 `docs/architecture/ci-cd.md`, `docs/architecture/protection.md`, `AGENTS.md`
