# Usage statistics

## Why

The owner does not know how people use the site. Cloudflare Web Analytics shows visits and pages, but not what a person does on the map: whether they draw a route, finish it, share it, and which features they use. The owner chose two levels: an anonymous counter for all browsers, and the actions of signed-in accounts.

## What Changes

- The app reports a short closed list of actions. A report holds only names from the list: no place, search text, name of a track or file, link, or browser name.
- For each visitor, the service adds one to a sum of the day. The browser itself remembers what it reported today, so the visitor gets no identifier and the request has no cookie.
- For a signed-in person, the service also stores which of these actions the account did, on which day, how often, and the time of the first one. These rows live for 12 months.
- The address `https://trailroutine.com/#nostats` switches both levels off in a browser, and `#stats` switches them on again. A browser with Global Privacy Control sends nothing.
- The owner reads the numbers with `node statistics.js` in `workers/account`.
- The Privacy page describes both levels, the time limit and the switch.
- The visible interface does not change.

## Capabilities

### New Capabilities

- `usage-statistics`: the list of events, the moment of each one, the sums, the actions of accounts, the switch, the protection and the report.

### Modified Capabilities

- `sign-in`: the list of stored data, the operations of the service, and the time limit of the actions after the closing of an account.
- `account-interface`: a browser without a sign-in now sends anonymous counts to the account service.

## Impact

- `workers/account`: two operations, the migration `0003` (two tables), one more rate limit, one more statement in the daily cleanup, the report script.
- `web/`: the new folder `src/statistics/`, one call at the place where each action succeeds, `privacy.html`.
- `.github/workflows/check-web.yml` and `scripts/web-tests-key.sh`: a web test reads two files of `workers/account`.
- `docs/architecture/`, `AGENTS.md`.
- No new Worker, no new resource in Cloudflare and no new right for the deploy token. The deploy applies the migration itself.
