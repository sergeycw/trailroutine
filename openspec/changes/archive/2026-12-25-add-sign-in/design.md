# Design

## Context

`openspec/research/my-routes.md` holds the owner's decisions, the approved screens and the security notes. The facts below were checked in the source of `better-auth` 1.7.32 and in the Cloudflare documentation on 2026-12-25. Decisions marked [агент] were made by the agent without the owner.

## Goals / Non-Goals

**Goals:** a small sign-in service that a stranger cannot use to send spam, guess codes or take over an account; a merge that cannot break the site before the owner's steps are done.

**Non-Goals:** a password, more sign-in providers, a list of devices, the routes API, any interface.

## Decisions

- **Better Auth on D1, one Worker for the account and later the routes** (owner). It is open source, the data stays in our database, and a password is a later option of the same library. The binding goes in directly: `database: env.DB`.
- **Names** [агент]: `workers/account`, Worker and database `trailroutine-account`, domain `account.trailroutine.com`, paths `/auth/*`. The service will also hold the routes, so it is not called `auth`. `workers.dev` and version URLs are off.
- **Our own layer in front of the library** [агент]. Better Auth has many endpoints and wide request bodies. Our layer lets through a list of seven operations, requires the exact `Origin`, reads at most 4 KB and builds a new body from the known fields. The library alone checks `Origin` only when a cookie is present, so a foreign page could ask for codes.
- **Our layer writes the answers** [агент]. The library returns the session key in JSON; page scripts must not see it. It also hides errors of the email callback (`runInBackgroundOrAwait` only logs them) and answers success. Our layer counts the limits before the library runs and remembers the result of the send for this request.
- **Codes are stored as HMAC with the service secret** [агент]. The option `storeOTP: 'hashed'` is plain SHA-256, and a million variants take less than a second.
- **Limits on emails are counters in D1** [агент]. One `INSERT … ON CONFLICT … WHERE … RETURNING` counts and checks in one step, so parallel requests do not pass. The order is client, network, address, total: a refused request does not spend the common total. A counter key is an HMAC, so the table holds no readable address. With 10 codes a day and 3 attempts each, one address gets 30 guesses a day out of a million.
- **One IPv6 `/48` gets 40 codes a day** [агент, security check]. A home line or a cheap server often has a whole `/48`, that is 65 536 clients of `/64`, and could spend the common total alone.
- **Total 100 emails a day** [агент]: the plan includes 3000 emails a month. The number is the variable `EMAILS_PER_DAY`.
- **Two rate limits** [агент]: the Cloudflare counter for all requests (30 a minute) and the limiter of Better Auth in D1 for each operation. The Cloudflare counter is local to a data centre and approximate, so it cannot be the only one. The library does not count the session check (each start of the app would write to D1) and the code emails (they have their own counters).
- **Account linking stays at the library defaults.** Google joins an account by address only when Google reports the address as verified and our account has a verified address. `google` is not in `trustedProviders`: that option skips the check of the address.
- **A Google address must be ASCII** [агент, security check]. The library compares addresses in lower case, and lower case turns the Kelvin sign (U+212A) into `k`: a verified look-alike address would open the account of another person. `mapProfileToUser` is the only place that sees the address before lower case, and it marks such an address as not verified. The same check (`address.js`) works for the code emails.
- **Closed when something is missing** [агент, security check]. Without a secret or the database, the service answers `UNAVAILABLE`: without `env.DB` the library silently keeps accounts in memory. An answer to a request for a code is a success only after a real send.
- **Logs without requests** [агент, security check]. Workers Logs keep the client address and the callback query for 7 days in each request record. `invocation_logs = false` removes these records; our own lines hold only an error code. The library writes the OAuth state and the page address into its error lines, so our logger keeps only the fixed start of the message and the error code.
- **Little data** [агент]: Google scopes `openid email`; name, picture, Google keys, browser and client address of the session are not stored. A daily cron removes expired sessions, codes and counters.
- **Session 7 days, renewal once a day, no `cookieCache`**: a cached session would live after sign-out and account deletion.
- **Deletion needs a session younger than a day** (library default): an open laptop is not enough to destroy an old account.
- **Deploy switch `ACCOUNT_DEPLOY`** [агент]. The deploy token has no rights for a new Worker and D1, and a failed Worker deploy stops the site deploy. The job waits for the variable, so the merge does not depend on the owner's steps. The alternative, a job that may fail, would hide real failures later.
- **Local development**: `.dev.vars` sets the site and service addresses to `localhost`; cookies get the `Secure` flag only with an `https` service address.

Contract for the interface (change 3), all `POST` with a JSON body except `get-session`:

| Path after `/auth` | Body | Answer |
| --- | --- | --- |
| `GET /get-session` | | `{user: {email} \| null}` |
| `/sign-in/social` | `{callbackURL, errorCallbackURL}` | `{url}`: open it |
| `/email-otp/send-verification-otp` | `{email}` | `{ok: true}` |
| `/sign-in/email-otp` | `{email, otp}` | `{user: {email}}` |
| `/sign-out`, `/delete-user` | `{}` | `{ok: true}` |

An error is `{code}`; a rate limit is `429` with the text of `worker-limits`. Codes: `INVALID_REQUEST`, `INVALID_CODE`, `CODE_EXPIRED`, `TOO_MANY_ATTEMPTS`, `TOO_MANY_CODES`, `EMAIL_UNAVAILABLE`, `GOOGLE_UNAVAILABLE`, `NOT_SIGNED_IN`, `SESSION_NOT_FRESH`, `NOT_FOUND`, `UNAVAILABLE`. After Google, an error returns to `errorCallbackURL` as `?error=<code>`.

## Risks / Trade-offs

- A stranger can spend the codes of someone's address or replace a code that is on its way. The person can use Google or wait. Turnstile is the next step if this happens.
- A few IPv4 clients or several IPv6 networks together can spend the daily total of 100. Google still works, and the total is what protects the bill. The next step is the same.
- A send that failed still spends the limits: the counters run before the send, otherwise parallel requests would pass.
- The period of a limit starts with its first code, not at a clock hour. Around the end of a period, one address can get 10 codes within a few minutes; the daily limit still holds.
- `Retry-After` is always 60 seconds, also when a daily limit is spent. The error code `TOO_MANY_CODES` tells the app that a limit on codes is spent, not the request rate.
- The HMAC of a code does not include the address. The code is bound to its address by the database row, and the HMAC only protects a stolen database.
- The session cookie has the prefix `__Secure-`, not `__Host-`: this is the choice of the library. The cookie has no `Domain`, and other subdomains of `trailroutine.com` are ours.
- For an address outside Gmail and Workspace, Google's "verified" can be old: the address may have a new owner. The rule "one address is one account" accepts this.
- Before a password is added, read GHSA-qq9h-g4jm-xgf3 and GHSA-g38m-r43w-p2q7 again: both are about a password account that waits for the real owner of the address.
- D1 has no interactive transactions. A failure in the middle of a deletion can leave the account with no sign-in methods; a second deletion or sign-in repairs it.
