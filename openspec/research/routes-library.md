# Library of saved routes, tags and collections

Status: postponed by the owner on 2026-12-30. The item is in `openspec/backlog.md`, «Новые возможности». The questions at the end have no answer yet.

Research of 2026-12-30. No code. Marks: **[owner]** is a decision of the owner, **[agent]** is a proposal.
Related: `my-routes.md` (saved routes, 2026-12-25), `account-place.md` (where to save and find routes, 2026-12-30).

## Answer in short

- **[owner, 2026-12-30]** Tags are private. They give order and search in the library. A friend never sees a tag.
- **[owner, 2026-12-30]** A collection is a separate list. The owner of the routes adds routes to it on purpose. Friends open it by one live link. All other routes stay private.
- **[agent]** The direction is good, but most of it is early. The site has few accounts, and an account has few routes. A library with tags solves a problem of 50 or more routes.
- **[agent]** Collections come first, because they are useful from two routes. Tags come last, or never.
- **[agent]** Do a test without code first: copy a link to several tracks today and send it to the friends (section "Steps").
- **[agent]** Do not make a `Profile` tab. Nothing in the account is public, so the word promises a thing that does not exist. Keep the name `Saved routes` and the present panel.

## State now

- **Data.** The table `route` has a name, length, ascent, outline, dates and the line (`nktk`). It has no activity, tag or note.
- **Panel.** `Saved routes` is a list in the panel `Tracks`: 480 px on a computer, 310 px on a phone. A route has `Rename`, `Share…` and `Delete from account`. There is no search, sort, filter or selection of several routes.
- **Link to one route.** `Share route` makes `/r/<key>`: a copy that never changes. It works for a saved route that is not on the map.
- **Link to several tracks.** `Copy link for visible tracks` makes one `nktl=` link. It works without an account. The friend gets the tracks in their own list. There is no name of the group, no page and no messenger card.
- **Limits.** One object of the track storage is at most 2 MiB. An account holds 500 routes and 50 MB, and a route is at most 1.9 million characters. The account service answers 60 route requests a minute for one client.
- **Requests.** One saved route is one request. 5 and 30 routes are possible now. 100 routes are not: the service answers `429`. The app also loads only one route at a time.
- **Size.** 12 invented routes of 6 to 23 km gave 16 KB in the saved form and 10 KB in a link. The size of ordinary routes is not a problem. Large imported GPX files can be.

So the owner is right: a link to several private routes is possible now. A live link is new work, because the account service answers only a signed-in person about their own routes.

### Earlier decisions that this idea reverses

| Earlier decision | Where | Now |
|---|---|---|
| No live links and no shared access | `my-routes.md`, 2026-12-25 | Reversed for collections only |
| No folders | `my-routes.md` | Partly reversed: a collection is a group, but a route can be in several |
| No form with fields when a person saves | `my-routes.md` | Kept: a tag or collection is never asked at save |
| Share is a snapshot | `account-interface`, `tracks` | Kept for one route, reversed for a collection |
| The service answers only a signed-in person | `account` design | Reversed: first public read |
| One place for routes, no tabs, no gallery | `my-routes.md`, variant D | Kept |
| No account button on the map | `account-place.md`, flow C | Kept: `Saved N` in the header of `Tracks` opens the library in two presses |
| Statistics do not read the content of routes | `add-account-routes` | Kept: count collections, not their names or tags |

## How others do it

Checked on 2026-12-30 in the help pages. No accounts were made, so the behaviour itself is not tested.

| Service | Group | Shared group | Others can add | Viewer without account | Paid part |
|---|---|---|---|---|---|
| Komoot | [Collections](https://support.komoot.com/hc/en-us/articles/10269316327578-Collections) | [Live link](https://support.komoot.com/hc/en-us/articles/10331539580442-Share-and-embed-komoot-content), a change of privacy breaks it | Not verified | Yes, an account only to save | Personal collections need Premium |
| Strava | None; [filters by sport, distance, ascent](https://support.strava.com/en-us/articles/15401678-saved-routes-on-web) | None; [no routes in a club](https://communityhub.strava.com/developers-api-7/saving-routes-to-a-club-12713) | No | Not verified | [Making routes](https://support.strava.com/en-us/articles/15401971-how-do-i-create-and-manage-routes-on-the-strava-website) |
| Ride with GPS | [Collections](https://support.ridewithgps.com/hc/en-us/articles/7795141585307-Collections), a route in many; [tags](https://support.ridewithgps.com/hc/en-us/articles/4423179692187-Part-2-Club-Route-Library) in a club library | Live, by link or invitation | Yes, editors | Yes | Collections are in the [free plan](https://ridewithgps.com/pricing) |
| mapy.com | [Folders](https://help.mapy.com/my-mapy/features/) | [A copy](https://community.mapy.com/topic/682/live-sharing-of-a-route) (forum, no date) | No | Not verified | Subfolders |
| Gaia GPS | [Folders](https://help.gaiagps.com/hc/en-us/articles/115003640648-Managing-Folders-on-gaiagps-com) | [Live, by email](https://help.gaiagps.com/hc/en-us/articles/360000917048-Using-Shared-Folders-on-gaiagps-com) | Yes, a switch | Not verified | Not verified |
| CalTopo | A map with many objects | [Live link](https://training.caltopo.com/all_users/share/permissions) with read or write | Yes | Not verified | [Teams](https://caltopo.com/teams) |
| AllTrails | [Lists](https://support.alltrails.com/hc/en-us/articles/360018930952-How-to-create-a-new-custom-list) | [Shared lists](https://www.alltrails.com/press/alltrails-introduces-collaborative-lists) since 2024 | Yes | Not verified | Free |
| Google Maps | Lists | [Link](https://support.google.com/maps/answer/7280933?hl=en), can be switched off | Yes, a switch | Not verified | Free |

- Strava and Komoot take the sport from the planner. They do not ask for it later.
- A group for people is a collection, list or folder. Tags occur once, for the library of a club.
- Most shared groups are live. The one copy (mapy.com) has a forum topic from users who want it live.

## Tags and activity

| Routes | What helps |
|---|---|
| 5 | Nothing. The list fits on one screen |
| 30 | Search by name. A filter by activity is a small help |
| 200 | Search, filter, sort, and selection of several routes |

- **The app can set the activity.** Each routed segment keeps its profile: hiking, trails, road, gravel, MTB or touring. `routeActivity()` in `routing/line.ts` gives one activity if all routed segments agree.
- **It is not fully reliable.** It is the profile of the router, not the plan of the person. The default is hiking, so a person who does not change it gets a wrong tag. The person must be able to change the tag.
- **It is empty** for an imported GPX, for a line without routing, and for segments with different profiles. Do not guess from speed or slope.
- **[agent]** If tags come, the first tag is this activity. Free tags come only after a request. A route can have several tags.
- Old routes need one pass that reads the activity from their lines.

## Collections

**One route in several collections: yes [agent].** The collection holds a reference, not a copy. "Weekend gravel" and "Kazbegi in June" can both need the same route. A deleted route goes from all collections. A route removed from one collection stays in the others and in the library. The other option, one route in one collection, is a folder. A folder makes a person copy routes, and copies become different.

**The word: `Collection` [agent].** Komoot and Ride with GPS use it. `List` is already the list of tracks. `Folder` says that a route has one place. `Group` sounds like people.

**A collection can exist without a link [agent].** It is private until the person presses `Share`. A person can fill it first and show it later. `Stop sharing` makes it private again and does not delete it. The row says `Only you` or `Shared by link`.

**Fewest presses to add routes [agent]:**
- From the card of a saved route: `⋯` → `Add to collection` → name. Three presses.
- From the library: select routes → `Add to collection` → name. On a computer the checkbox appears under the pointer. On a phone a long press starts the selection.
- From a tag: press the tag → `Add these 4 to a collection` → name. This adds the present routes one time. A new route with this tag does not go into the collection, because a tag must never share a route.
- From the collection: `Add routes` opens the library with checkboxes.
- The last item is always `New collection…`. It asks only for a name.
- A shared collection shows the link icon in this menu. After the press, a notice says `Added. Friends see it now` with `Undo`.

**How tags and collections look different [agent].** A tag is a small round chip above the list. It only filters, and has no page, menu or link. A collection is a row with a picture of its routes and an arrow. It has its own section, its own screen and `Share`.

## Place of the library

| | Map | Computer | Phone | Several routes, sort | Cost |
|---|---|---|---|---|---|
| **A. Present panel [agent]** | Stays, 960 px of 1440 free | Rows, search, chips, collections | The same panel | Selection yes, sort in a menu | S |
| B. Wide panel, 900 px | 540 px free | Table with columns | Must be full screen | Best | M |
| C. Page `/routes` | Gone | Cards | Full screen | Good, but `Show on the map` leaves the page | M to L |

- A keeps the main rule: maximum space for the map. A person who looks for a route wants to see it on the map.
- B is better only for a long list. Look at it when a real account has about 50 routes.
- C adds a second place for routes, and the map must load again after each visit. The word `Profile` has the same problem and also promises a public side.
- The page of a friend is not the library. It uses the layout of the present route page.

## Live link of a collection

**Who opens it.** Four to ten friends who ride together at weekends. They already have a chat in a messenger. The chat is the group; the site does not need one.

**What the friend sees.** The page `/c/<key>`: name, number of routes, all lines on the map in different colours. A press on a route shows its length, ascent and profile. `Add all to my tracks` and `GPX` work without an account.

| Event | The friend sees at the next opening |
|---|---|
| The owner changes a route and presses `Save changes` | The new line. Changes that are not saved are not visible |
| The owner adds, removes or deletes a route | The new list. An empty collection says that it has no routes |
| `Stop sharing`, `New link` or a closed account | `This collection is not shared any more`, the same text as for a wrong link |

**Copies stay.** A route that a friend added to their tracks, or saved as GPX, is a copy. It does not change and nobody can take it back. The page and the share window must say this. `New link` stops the old link; it does not remove a person who gets the new one from a friend.

**Description and photos.** A saved route keeps its description if the text was written while the route was on the map and then saved. The page can show it. But a person can have a private note there, so the share window must say that friends see descriptions. Photos found for one share go only into that link. First version: no photos.

**Messenger card.** A `/r/` card is drawn by the browser of the author one time and never changes. A live collection changes, and messengers also keep their own copy. First version: the name, the number of routes and the common picture of the site. Later, the browser of the owner draws a new picture after a change.

### Service and data

- `collection(id, userId, name, shareKey, createdAt, changedAt)`: `shareKey` is empty while the collection is private.
- `collection_route(collectionId, routeId, position)`: the owner of both ids must be the signed-in person. A deleted route leaves this table in the same batch.
- `GET /shared/<key>` is the first operation without a session. The key is 128 random bits, not a hash and not an id. It has its own rate limit (next free `namespace_id` is 1014).
- The answer holds the collection name and, for each route, the name, length, ascent, outline, line and description. It never holds an email, account id, route id, tag, date of saving, other collection or a route outside the collection. The answer is built from a closed list of fields. The saved line must be read and written again without other data.
- A wrong, stopped or closed link gives the same `404`. The answer is `no-store`, so a stop works at once.
- One request gives all lines, so 30 routes are not 30 requests. Limit: 30 routes and about 4 MB in one collection **[agent]**.
- Closing the account must clear `shareKey`. If not, `reopen.js` would open old links again.

### Privacy, abuse, cost

- **Home.** The start of a route is often a home. A live link can show it again and again, also for routes changed later. The first share must show one line: `Friends see the full line, also its start`. An automatic cut of the start is later work.
- **Search engines:** `noindex`, as on `/r/`. The key is in the address, so it can be in logs of Cloudflare. Error reports already remove the path.
- **Abuse** is low: no public catalogue, comments or search. A name can still be offensive. The page needs a way to report it (the present feedback form), and the owner of the service needs a command that stops one link.
- **Privacy page.** It says now that a shared route is a copy. Add: a collection link shows the present saved routes; who has the link can open it; how to stop it; copies of friends stay; closing the account stops all links.
- **Security review:** required before the merge of the public read. This is the largest risk of the idea.
- **Operation:** no new paid service is needed. Reads by some friends are small next to the map tiles. The real cost is support of one more public address for years.

### Other ways to share, for comparison

| Way | Adds | Costs | Size |
|---|---|---|---|
| Snapshot link of a collection | Name and page; the stored copy cannot change | A later route is not in it; a sent link cannot be taken back | S to M |
| **Live link [owner]** | One link, always present, can be stopped | Public read, controls, review | M + M |
| Invited people by email | Removal of one person | Sign-in for friends, their emails in our data, letters | L |
| Group with members who add routes | A common library | Roles, conflicts, moderation, leaving | L or more |

## Steps

Each step is one change and one pull request. Each step needs a signal from the step before.

| # | Step | Data and service | Size | Signal before the step |
|---|---|---|---|---|
| 0 | **Test without code.** Show 3 to 5 routes, press `Copy link for visible tracks`, send the link to the friends for two or three weekends | Nothing | 0 | None |
| 1 | **Collections, private.** Section in `Saved routes`, `Add to collection`, open all routes on the map with one press | Two tables, five operations, one read of all lines | M | Friends open the link, or the owner sends a new link because routes changed |
| 2 | **Live link.** `Share`, `Stop sharing`, `New link`, page `/c/<key>`, privacy text, security review, events for shared and opened collections | `shareKey`, public read, rate limit, command to stop a link | M to L | At least 3 accounts have a collection, or the owner uses it each week |
| 3 | **Card with a picture** | Storage of a picture that can change | S to M | Collection links are opened on several days |
| 4 | **Search and activity tag** in the library | Column `activity`, one pass over old routes | S to M | An account has more than 30 routes |

- **Why collections before tags.** A collection has value from two routes, a tag from about 30. A collection does not need tags. If tags came first, the owner would do work for a list that fits on one screen.
- **Search can move.** Search by name is S and needs no data change. It can come at any time if a real list becomes long.
- **Step 1 alone is weak for other people.** It is useful for the owner: one press opens a set of routes. If step 0 is successful, do steps 1 and 2 without a pause.
- **Statistics.** `route-shared` counts a link to one route and a link to several tracks together. `link-opened` counts only the page of one route. So the statistics cannot show step 0; ask the friends. The number of routes in an account comes from the table `route`. The limits 3 and 30 are judgements, not measurements.

**Do not build now [agent]:** a profile page, public collections, invited people, members who add routes, comments, free tags, subfolders, a wide panel, sort by many columns. There are too few people to use them, and each one adds text or buttons to a clean interface.

**Is it premature?** Tags and a large library: yes. A live collection: possibly not, because the owner has a real group of friends. But this is one person. Step 0 costs nothing and shows if the friends open links at all.

## Mock-ups

Two sheets (1440x900 and 390x844) show places A, B and C, the way from a tag to a collection, the collection of its owner and the page of a friend. They are not in the repository. The routes are invented.

## Questions for the owner

1. **Start?** (a) Step 0 with the friends for two or three weekends, then decide — no cost **(recommended)**. (b) Steps 1 and 2 now — M plus M to L, with a security review.
2. **Place?** (a) The present panel `Saved routes`, no profile — S **(recommended)**. (b) A wide panel — M, less map. (c) A separate page — M to L, no map.
3. **Descriptions on the page of friends?** (a) Show them, with a line in the share window — S **(recommended)**. (b) Do not show them — no cost, but friends see less than in a link to one route.
4. **Picture in the messenger?** (a) Name and common picture first — S **(recommended)**. (b) A drawn map at once — S to M more, and it becomes old after a change.
