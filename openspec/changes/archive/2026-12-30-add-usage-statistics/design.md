# Design

## Context

`workers/account` holds the optional sign-in and the saved routes. The app sends it no request in a browser without a sign-in. The design of `add-account-routes` limits the statistics about an account to three facts: the country at sign-up, the day of the last visit, and the number of routes with their dates. The owner now extends this decision: they want an anonymous counter for all visitors and the actions of signed-in accounts. The three facts stay as they are.

## Goals / Non-Goals

**Goals:**

- The number of browsers per day, new and returning.
- The path of a person: opened the site, started a route, finished it, shared it or saved it.
- The use of the main features.
- For an account: which of these actions, on which day, in which order.

**Non-Goals:**

- Places, search text, names of tracks and files, links, IP addresses, browser names, and emails in the statistics.
- An identifier of a visitor, third-party analytics, a consent banner, a page for the owner.
- The number of people in a month. Sums of days cannot give it: a browser that comes on two days is in both.

## Decisions

### Where the events go

- **The existing Worker `trailroutine-account` receives them.** A new Worker needs a right that only the owner can give to the deploy token. The CI job `account` already applies migrations before the deploy.
- **Two operations, not one** [агент]. `POST /statistics` never reads the cookie. `POST /statistics/account` takes the person from the session. One operation for both levels would hold the sum and the account in one request, and a later change could connect them by mistake.
- **The host of the service has the cookie of the session.** `credentials: 'omit'` in the app keeps the cookie out of the anonymous request. The service also does not look at a cookie that comes anyway.
- **The body is a string, so the request has the type `text/plain`** [агент]. The browser then sends no preflight. The service does not check the type, but it checks the origin first.

### Table of the requests

| Request | Body | Answer |
| --- | --- | --- |
| `POST /statistics` | `{"events": ["visit", "new-browser"]}` | `200 {"ok": true}` |
| `POST /statistics/account` | `{"events": ["route-saved"]}` | `200 {"ok": true}`; `401 NOT_SIGNED_IN` |

Both: at most 512 bytes; `400 INVALID_REQUEST` for a name outside the list or a repeated name; `403` for another origin; `429`; `503 UNAVAILABLE` when the database does not answer.

### Tables

- `eventCount`: `day`, `event`, `count`. One row for a day and an event. A row says nothing about a person, so it has no time limit.
- `accountEvent`: `userId`, `day`, `event`, `count`, `firstAt`. One row for an account, a day and an event. `firstAt` gives the order of the actions. The order holds only the first time of each action in a day.
- Days are in UTC in the app, the service and the report.
- **The rows of an account live for 12 months** [агент]. This is enough to compare a season with the season before. The daily cleanup deletes older rows, also those of a closed account. All other data of a closed account stays (owner, `add-account-routes`).

### Once a day without an identifier

The key `nakarte-web:statistics` in `localStorage` holds the day and the names that this browser reported on it. The app writes the key before it sends the request. So a browser with a full or closed storage sends nothing, instead of a new visit at each start. A lost request is a smaller number: there is no second try, no message and no report to Sentry.

An anonymous event also reports `visit`, if the browser did not report it that day. A tab can stay open for days, and without this rule a day could have more started routes than visits.

`isNewBrowser` (`first-visit.ts`) looks for any key `nakarte-web:*`. The app reads it before the statistics write their key. The first visit card and the attribution use the same value, so they do not change.

### The moment of each event

| Event | Moment |
| --- | --- |
| `visit` | The app starts. |
| `new-browser` | Together with `visit`, when the storage had no key of the app. Returning browsers are `visit` minus `new-browser`. |
| `route-started` | A new route gets its first point. The ruler does not count. |
| `route-finished` | The first edit of a new route ends, and its line has two points or more. |
| `route-shared` | The storage has the link, and the person copied it or gave it to another app from the share sheet. |
| `route-saved` | The account service stored the route. |
| `file-saved` | The browser got a GPX or KML file. |
| `file-opened` | A file or a link in the search box gave a track. |
| `link-opened` | The page of a received route opened. The own route of the browser does not count. |
| `search-used` | The person chose a place in the results. |
| `profile-opened` | The person opened the profile. The profile inside the page of a route does not count. |
| `heatmap-on` | The person turned the Strava heatmap on. |
| `sign-in-opened` | The sign-in window opened by an action of the person. Only in the sums: a signed-in person has no such window. |

- **3D is not in the list** [агент]. The app has a 3D picture of a route, but it is a still picture that the page of a route draws itself. There is no action to count: its number would repeat `link-opened`.
- **«Shared» and «saved» are two numbers** [агент]. A union needs a third event, and the browser would have to remember it. The report shows both.
- **Autosaved routes, routes of the address and a draft are not actions of a person.** The app counts an action where it succeeds, and the start of the app uses other code.
- **The list lives in two files.** `workers/account` and `web/` are separate packages. A web test compares the lists, so a change of the list in the service starts the web tests too.

### Switch

- `#nostats` writes the key `nakarte-web:no-statistics`, `#stats` removes it. The app removes the parameter from the address at once and keeps all others. It also works beside the parameters of old links, on `/r/<key>`, in an open tab and at the old address, whose redirect keeps the fragment.
- The switch stops both levels, so the owner marks their own browsers with it. Any visitor can use it, and the Privacy page names it.
- **No message about the switch** [агент]. The visible interface must not change. The address without `nostats` is the only sign.
- `navigator.globalPrivacyControl` stops both levels too.
- The app sends only from `siteOrigin`. A dev server, `vite preview`, a test and the old address send nothing.

### Cost

The limits and prices are from the Cloudflare documentation on 2026-12-30.

- [D1](https://developers.cloudflare.com/d1/platform/pricing/): the paid plan includes 50 million written rows a month, then $1.00 for a million. An event is one written row (the tables have no index besides the primary key). 1,000 browsers a day with 10 events each are 0.3 million rows a month.
- [Rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/): the period is 10 or 60 seconds, and a counter belongs to one location of Cloudflare and is approximate. The statistics have their own counter (60 requests in 60 seconds), so they cannot use up the requests for a sign-in.

### Report

`node statistics.js [days]` in `workers/account` calls `wrangler d1 execute` as `reopen.js` does. It prints four tables: people, path, features, and the actions of each account with its email. The email comes from the table `user` at the time of the report. `--local` reads the local database.

## Risks / Trade-offs

- **The storage keys can need consent.** Article 5(3) of the [ePrivacy Directive](https://www.legislation.gov.uk/eudr/2002/58/article/5) asks for consent before a site stores or reads information in the device of a user. It has two exceptions: the transmission of a communication, and a service that the user explicitly asked for. The [EDPB Guidelines 2/2023](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) name local storage, and they say that the article applies when information from it, or a result made of it, leaves the device (paragraphs 44, 52 and 53). So the memory of the day is in the scope of the article. Countries differ in the exceptions. In France, the [CNIL](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience) frees audience measurement from consent only under conditions: for the publisher alone, only anonymous statistics, no connection with other processing. The sums aim at these conditions. The actions of accounts are not anonymous and do not meet them. → The Privacy page tells what is counted and how to switch it off, and the app respects Global Privacy Control. This is not legal advice; the owner accepts the risk or asks a lawyer. To remove the risk of the second level, make it depend on a consent in the account.
- **Anyone can add to the sums.** The check of the origin stops other sites, but not a script. → The limit of requests slows it down. The numbers are for decisions about the product, not for money.
- **The sums are too small.** Ad blockers, Global Privacy Control, browsers without storage and many people behind one IP address lose events. → Compare days with each other and not with other tools.
- **A private window is a new browser each time.** → «New» is an upper limit.
- **The path is not a strict funnel.** A person can share a route from yesterday, so a day can have more shared routes than finished ones. An edit that continues after a reload does not count as finished.
- **The heatmap can count without a press.** A person who changes `l=` in the address of an open tab turns it on too. This is rare.
- **A sign-in in an open tab gives the account no `visit` that day.** Its other actions count.
- **The switch does not stop the three facts.** The service still writes the day of the last visit of a signed-in account.
