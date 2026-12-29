# Proposal

## Why

A small change needs 22–27 minutes from a ready pull request to production. The same tests of `web/` run three times: on the pull request, on the push to `master` and in the deploy. The runs are sequential inside a job. The owner asked to make the delivery faster.

## What Changes

- The tests of the app are in one reusable workflow, `web tests`, with parallel jobs and shards.
- `check web` runs only on a pull request. After a green check it saves a mark for the tested code.
- The deploy does not run the tests again when the mark for the same code exists. Without the mark it runs all the tests before the publication.
- The deploy does not trust a mark from a fork.
- After the publication, the check of production waits for the new version, not for a fixed 60 seconds.
- In CI, a failed test of the app gets one retry. The browser tests use 3 workers.
- The badge in `README.md` shows the deploy, because `check web` has no runs on `master`.

Not in this change: the split of the largest test files (pull request 306), the tests of the Workers, paid runners.

## Capabilities

### Modified Capabilities

- `clone-deploy`: when the deploy runs the tests of the app
- `clone-monitoring`: what the check after a deploy waits for

## Impact

`.github/workflows/`, `scripts/web-tests-key.sh`, `scripts/prod-wait.sh`, `web/vitest.config.ts`, `web/playwright.config.ts`, documents. The app does not change.
