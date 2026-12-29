# Design

## Context

Times of the last successful runs before the change (2026-12-28):

| Job | Time | Longest steps |
| --- | --- | --- |
| `check web`: `unit` | 495 s | Vitest 462 s |
| `check web`: `e2e-chromium` | 301 s | e2e 244 s |
| `check web`: `e2e-webkit` | 310 s | e2e 253 s |
| `deploy pages`: `pages` | 957 s | Vitest 542 s, e2e 325 s |
| `deploy pages`: `smoke` | 69 s | pause 60 s |

The publication itself (`wrangler pages deploy`) takes 18 s. The other time is tests that the pull request already ran.

## Decisions

### The mark is an artifact with the hash of the code in its name

`scripts/web-tests-key.sh` makes one hash from the git hashes of `web/`, `scripts/check-no-author-hosts.mjs` and `web-tests.yml`. The job `test` of `check web` uploads an artifact `web-tested-<hash>`, and the job `changes` of the deploy looks for this name.

The hash is of the files, not of the commit. A pull request run tests a merge commit that never gets to `master`. The commit after the merge has the same files if nobody changed `web/` in between. If somebody did, the hash is different, and the deploy runs the tests. This is stronger than the previous check: the ruleset does not require an up-to-date branch.

Alternatives:

- A commit status or the result of the pull request found by the merge commit: they tell that some tree was green, not that this tree was.
- A merge queue: GitHub gives it only to repositories of organizations.
- `actions/cache`: `master` cannot read a cache of a pull request.

An error always goes to the safe side. No artifact, an expired artifact, an error of the API or of the script means that the deploy runs the tests.

### A mark from a fork does not count

The repository is public. A pull request from a fork can change `check-web.yml` and upload an artifact with any name. The deploy accepts an artifact only if `workflow_run.head_repository_id` is the id of this repository. For a run from a fork it is the id of the fork, and it can be `null` when the fork is deleted. Both do not pass. A person who can push a branch to this repository can already change the deploy itself, so this check adds no new trust.

### All tests in shards, all jobs on Ubuntu

Vitest is in 4 shards, and each e2e project is in 2. Both projects took almost the same time, thus a split of only one gives nothing. In total there are 9 jobs. GitHub runs up to 20 jobs in parallel on the free plan, so a new push to a pull request cancels its previous run.

Vitest divides the files by their number, not by their time. Pull request 306 split the largest files, so no file decides the time of a shard. The browser tests use 3 workers: they share one Chromium with one GPU process, and 10 workers were only 4% faster than 3 and caused timeouts.

### The deploy does not run e2e on the exact published build

Before, the deploy ran e2e on the build with the real keys and Debug IDs. Now e2e run on a build of the same code with a fake Sentry DSN, without the Google key and without the engine files. The e2e replace all of these with stubs, so they did not test the real ones before either. These checks stay in the deploy on the published build: the engine files are present, no source maps, no author hosts. After the publication, `smoke` checks the site.

### The check after the deploy waits for the version

Vite puts a hash in the name of the main script. The job `pages` gives this name to `smoke`, and `scripts/prod-wait.sh` waits until both addresses serve it and the engine file answers `206`. It wants three good rounds in sequence, because in the first seconds the answers can go back to the old version. The limit is 3 minutes.

If only `functions/` changed, the name of the script stays the same. Then the wait ends after three rounds and does not prove that the new functions answer. The engine file goes through a function, so a `500` in the functions still stops the wait.

### One retry in CI

A slow runner sometimes fails one test, a different one each time, and each such failure cost a full run. The risk: a retry hides a real problem that occurs only sometimes. The reports of Playwright mark such a test as flaky. Locally there is no retry.

## Risks

- A file outside the three paths can become an input of the tests. Then the mark is wrong. The comment in the script tells to add the path. Now `web/` reads no other file of the repository in its tests.
- The mark lives 90 days, the default of the repository. An older one means one more run of the tests.
- Tests that depend on the date can be green on the pull request and red later. The deploy does not see this until `web/` changes.
