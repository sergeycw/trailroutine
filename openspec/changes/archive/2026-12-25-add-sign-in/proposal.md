# Proposal

## Why

The owner approved optional sign-in and saved routes (`openspec/research/my-routes.md`). People who want their routes on every device need an account. This change is the first of three: it adds only the service that signs a person in. The routes API and the interface come in the next two changes.

## What Changes

- A new Worker `workers/account` on `account.trailroutine.com` with a D1 database and Better Auth.
- Sign-in with Google and with a one-time code by email, the current session, sign-out and account deletion.
- Limits on code emails (per address, per client and per day in total) and clear answers when no code can go out.
- Tests in `workerd`, the workflow `check-account.yml`, and a deploy job that stays off until the owner turns it on.
- `accountUrl` in `web/src/config.ts`. The app does not use it yet: for a person without sign-in nothing changes.
- Not in scope: a password, the routes API, the interface, the Privacy page.

## Capabilities

### New Capabilities

- `sign-in`: the sign-in service: Google, a code by email, the session, sign-out, account deletion, limits and stored data.

### Modified Capabilities

- `worker-limits`: a Worker can answer on its own domain instead of the `workers.dev` address.
- `clone-deploy`: the deploy of the account service behind a switch, with migrations before the Worker.

## Impact

- New: `workers/account/`, `.github/workflows/check-account.yml`.
- Changed: `deploy-pages.yml`, `prod-check.yml`, `scripts/prod-check.sh`, `dependabot.yml`, `web/src/config.ts`, `docs/architecture/`, `AGENTS.md`, `README.md`, `openspec/backlog.md`.
- New dependency: `better-auth`, only in the Worker.
- Owner steps: the first deploy, the Google OAuth client, two groups of secrets, Email Sending for the domain, token rights.
