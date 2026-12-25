# Design

## Context

The sign-in service (`workers/account`, archive `add-sign-in`) runs on `account.trailroutine.com` with Better Auth 1.7.32 and D1. `openspec/research/my-routes.md` holds the owner's decisions and the approved screens. Decisions marked [агент] were made by the agent without the owner. The facts about wrangler and Better Auth were checked in their source on 2026-12-25.

## Goals / Non-Goals

**Goals:** an API that gives a person only their own routes; an account that the person can close and the owner can open again; simple statistics without a profile of the person; a deploy that works with the present token rights.

**Non-Goals:** any interface, sync, a conflict check between devices, sharing of saved routes, removal of the data of closed accounts.

## Decisions

### Routes

- **One table `route` in the same D1, and the track string in the row** [агент]. A list, a limit and a save are one statement. R2 would need two writes without a common transaction. A D1 row holds at most 2,000,000 bytes, so a track string has at most 1,900,000 characters; the alphabet of `nktk` is ASCII, so a character is a byte.
- **Limits: 500 routes and 50 MB per account** [агент]. One database holds 10 GB for all accounts. 500 routes of the largest size would take 950 MB, so the number alone does not protect the database. The checks are inside the `INSERT` and the `UPDATE`: parallel saves cannot pass them.
- **Every statement names the route and the account.** There is no separate check of the owner that a later change can forget. A route of another account and a missing route take the same path in the code, so the answers are the same.
- **`404` also for a closed account in the middle of a request.** Every statement asks that the account is open: the session check runs before it, and the account can close between the two.
- **The app sends the name, the length, the ascent and the outline** [агент]. The service does not parse `nktk`: this needs the code of the app in the Worker and reads the content of the route. The outline is a short ASCII string of the app for the thumbnail; the service only checks its length and characters. The app must treat it as data and not as markup.
- **Last save wins** (owner). `PUT` replaces the whole route. `PATCH` changes only the column `name`, and `savedAt` stays: a new name is not a save of the route.
- **Deletion of one route is real.** The decision to keep the data is about the account.
- **A separate rate limit, 60 requests a minute** (`ROUTES_LIMITER`) [агент]. A person who opens many routes must still be able to sign out or to ask for a code.

### Closing of an account

- **The mark is `closedAt` on the row of the user** (owner: only a mark, no time limit, no purge). The table of routes has no cascade, so a deletion of a user by mistake fails and does not take the routes with it.
- **Our own operation in place of `deleteUser` of the library.** The library can only delete. The library operation is off, and the path is not in the list of operations. Our operation keeps the rule of a session younger than a day.
- **The mark and the end of the sessions are one batch.** A sign-in at the same moment can still add a session after it. So the session check and every statement of the routes read the mark too.
- **The refusal comes from the hook that creates a session.** This is the last step of both ways of sign-in, after the proof of the address. For Google there is one more check before it, because the library joins a new Google account to the account before the session: a closed account must not change. A request for a code sends an email for a closed account too: a different answer would tell a stranger about the account.
- **Not erasure.** No text for people may say that the data is erased.

The owner opens an account again with one command from `workers/account` (Node 22, signed in to wrangler):

```bash
node reopen.js person@example.com
```

One id under `opened` in the answer means success; no id means that there is no closed account with this address. The shell reads the line first: put an address with other characters than letters, digits, `.`, `-`, `_` and `+` in quotes, and look at it twice. The person then signs in as usual and sees the same routes. The person proves the address again at sign-in, so a wrong decision does not give the routes to a stranger.

- **A script, not an SQL line to copy.** The address comes from a letter, and a valid address can hold an apostrophe: `'or+1--@evil.example` would open every closed account. The script checks the address, escapes it and starts wrangler without a shell.
- **Two places end a late session.** A sign-in can add a session at the moment of the closing. The first use of this session deletes it, and the script deletes the sessions before it clears the mark. Without this, an old cookie would open the account after the owner opens it again.
- **The closing clears the cookies itself.** The sign-out of the library has a rate limit, and a refusal would leave the cookies in the browser.

### Statistics

- **Three facts** (owner): the country at sign-up, the day of the last visit, and the number of routes with their dates, counted from the table `route`. The country comes from `request.cf.country`; `XX` (unknown) and `T1` (Tor) become null.
- **The visit is the session check of the app and every request for routes.** The write has the condition "the day is older than today", so parallel requests write once. The day is in UTC. A failure goes to the log without data of the person.

A question that the owner can ask the database (no addresses in the answer):

```sql
select "country", count(*) as "accounts", sum("closedAt" is not null) as "closed",
    sum("lastVisitOn" >= date('now', '-30 days')) as "active in 30 days",
    sum((select count(*) from "route" where "userId" = "user"."id")) as "routes"
from "user" group by "country" order by "accounts" desc;
```

- **The table of request rates holds HMAC keys** [агент]. The library writes the client address into the key as text. The option `customStorage` lets us count with one atomic statement and the same keyed hash as the counters of emails. This also closes a gap: the storage of the library reads and writes in two steps, and parallel requests could pass a limit.

### Deploy

- **`wrangler.toml` has no `routes`.** With `routes`, each `wrangler deploy` asks the API about the zone, and the deploy token has no rights for it (error 10084). Without `routes`, wrangler does not touch the domains of the Worker, and the attached domain stays. Wider rights for the token would let a leaked CI secret change the DNS of the site. If the domain is ever lost, the owner attaches it once with `npx wrangler@4.148.0 deploy --domain account.trailroutine.com` from `workers/account`.
- **The migration goes in before the code, and the old code must work with it.** The new columns are nullable, and the old code does not read the new table.

### Contract for the interface

All requests need the exact `Origin` and `credentials: 'include'`; bodies and answers are JSON. `route` is `{id, name, length, ascent, outline, createdAt, savedAt}`. `length` and `ascent` are whole metres or null, `outline` is a string of at most 1000 printable ASCII characters or null, `name` has 1 to 255 characters.

| Request | Body | Answer |
| --- | --- | --- |
| `GET /routes` | | `{routes: [route]}`, the last saved first |
| `POST /routes` | `{name, nktk, length?, ascent?, outline?}` | `201 {route}` |
| `GET /routes/{id}` | | `{route}` with `nktk` |
| `PUT /routes/{id}` | the same as `POST` | `{route}` |
| `PATCH /routes/{id}` | `{name}` | `{route}` |
| `DELETE /routes/{id}` | | `{ok: true}` |
| `POST /auth/close-account` | `{}` | `{ok: true}` |

New codes: `ROUTE_NOT_FOUND` (404), `TOO_MANY_ROUTES` and `STORAGE_FULL` (409), `ROUTE_TOO_LARGE` (413), `ACCOUNT_CLOSED` (403, or `?error=ACCOUNT_CLOSED` after Google). The other codes are in the design of `add-sign-in`.

### Notes for the interface

- The dialog and the Privacy page must say that the account is closed, that the data is kept and that support can restore it. They must not say that the data is erased.
- `ACCOUNT_CLOSED`: tell the person to write to support. `SESSION_NOT_FRESH`: ask to sign in again.
- Anyone can put any text into `?error=` of a link. Show a message only for the known codes.
- `PATCH` does not change the name inside `nktk`. Take the name from the answer when a route opens, and compare "unsaved changes" with the opened track.
- A `POST` whose answer was lost and that the app repeats makes a second route.
- "Undo" after a deletion needs a delayed request or a new save, which gets a new identifier.

## Risks / Trade-offs

- [The data of closed accounts stays without a limit] → owner decision of 2026-12-25; the texts for people must say it.
- [A closed account gives a different answer after the right code] → only the owner of the address sees it.
- [Google with an address that is not verified gives `account_not_linked` when an account exists and `email_not_verified` when it does not] → this is the behaviour of the library from before this change. It needs a Google account with an unverified foreign address.
- [Many accounts of one person can fill the database of 10 GB: 200 full accounts of 50 MB] → above 8 GB the service refuses saves with `503` and writes a line to the log. Sign-in, reading and deletion still work. A usual route takes some kilobytes; a second database or R2 is a later change.
- [The code from before this change does not know `closedAt`: after a rollback, closed accounts can sign in] → do not roll the Worker back past this change, fix forward.
- [The deploy without `routes` was checked only in the source of wrangler and with `--dry-run`] → `ACCOUNT_DEPLOY` goes to `on` after the merge, and the live check of the service runs right after the deploy. If it fails, the variable goes back to `off`.
