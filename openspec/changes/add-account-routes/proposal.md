# Saved routes, account statistics and closing of an account

## Why

The sign-in service is on `account.trailroutine.com`, but an account holds nothing yet. The interface (PR 3 of `openspec/research/my-routes.md`) needs an API for the routes that a person saves in the account. The owner also decided to count the accounts and to keep the data of a person who leaves. The CI cannot deploy the service: `wrangler deploy` tries to attach the domain, and the deploy token has no rights for the zone.

## What Changes

- The service gets the operations of saved routes: the list, open, save, replace, rename and delete. Only the owner of a route can use it.
- A route has a size limit, and an account has limits on the number and the total size of its routes.
- The service stores the country at sign-up and the day of the last visit of an account.
- **BREAKING**: `POST /auth/delete-user` goes away. `POST /auth/close-account` closes the account: nobody can use it, and its data stays. No app calls the old operation yet.
- A later sign-in to a closed account gets the error `ACCOUNT_CLOSED`. The owner of the service opens the account again by hand.
- The table of request rates holds a keyed hash and not the client address.
- The deploy of the service in CI no longer touches its domain.

## Capabilities

### New Capabilities

- `saved-routes`: the routes that a person saves in the account: operations, privacy, limits.

### Modified Capabilities

- `sign-in`: closing in place of deletion, sign-in to a closed account, account statistics, the list of stored data.
- `clone-deploy`: the deploy of the account service keeps its domain.

## Impact

- `workers/account`: the code, the tests, the migration `0002`, one more rate limit in `wrangler.toml`.
- `.github/workflows/deploy-pages.yml`: only a comment. `docs/architecture/`, `AGENTS.md`, `openspec/research/my-routes.md`, `openspec/backlog.md`.
- `web/` does not change: without sign-in the app works as before, and there is no interface for sign-in yet.
