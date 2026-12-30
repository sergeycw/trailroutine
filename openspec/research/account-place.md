# Account: where to save a route and where to find it

Research of 2026-12-30. A tester gave two comments, and the owner agrees with both:

1. The row `Save to your account` under the track list looks strange and takes much space.
2. It is not clear how to save a route to the account.

Status: done. The owner selected flow A on 2026-12-30, see [Decision](#decision-of-the-owner). «Now» and «present» in this document are the state before that change. Marks: **[owner]** is a decision of the owner, **[agent]** is a proposal or a judgement of the agent. The present look comes from [my-routes](my-routes.md) (variant D, 2026-12-25). This document judges that decision again, with the comments of a real person.

Fixed limits **[owner]**: the interface is clean and the map gets the maximum space. Sign-in is optional, and there is no request to the account service before it. Old links, tracks in the browser and saved routes continue to work. `Share route` is a separate action and needs no account.

## How it is now

The press counts start from the map with the panels closed, unless the table says otherwise. They do not include the pages of Google and the typing of an email address and a code.

| Case | Steps | Presses, computer | Presses, phone |
| --- | --- | --- | --- |
| First visit, no account | The map and all tools work. The account is not visible until the person opens `Tracks` or selects a track | 0 | 0 |
| Keep a new route | `Done`, bookmark in the card, `Continue with Google`. The route then saves itself | 3 | 3 |
| Come back, open a saved route | `Tracks`, row `Saved in your account`, route | 3 | 3 |
| Open a saved route on another device | `Tracks`, `Sign in`, `Continue with Google`. The app shows `Tracks` again, not the saved routes. Then the row and the route | 5 | 5 |
| Save the edits of a saved route | `Done`, `Save` in the amber row | 2 | 2 |
| Sign out | `Tracks`, row, letter, `Sign out` | 4 | 4 |

The number of presses is not the problem. The person must guess in these places:

1. **The bookmark has no word.** It is the smallest control of the card (24 px) and it stands next to the cross. Its name shows only on hover, thus a phone never shows it. The labelled buttons are `Edit`, `Profile`, `GPX` and `Share`, so a person looks for `Save` there and finds `GPX` and `Share`.
2. **The bookmark has two actions.** An empty bookmark saves the route. A filled bookmark opens the list of saved routes. A person who presses it again to remove the route gets a different panel.
3. **The track menus do not have the action.** Neither `...` of the card nor the menu of a track in the list can save to the account.
4. **The row `Save to your account` does not save.** Its button is `Sign in`, and after the sign-in no route is saved. The row describes an action that is in a different place. This is a wrong text, not only a strange look.
5. **The panel says three things about storage**: `Only in this browser`, `Save to your account`, `Open your routes on any device`. After a sign-in, `Only in this browser` stays under tracks that have the bookmark of the account.
6. **The sign-in on a new device ends in the wrong place.** The person signs in to get the routes and sees an empty list `On the map`.
7. **The unsaved state shows twice.** The bookmark stays filled, as if all is saved, and the amber row below says `Unsaved changes`.
8. **`Save` already means a different thing.** The page of a route from a link has a solid button `Save`. It puts the route in the track list of this browser, not in the account. The notice `Route not saved` has the same meaning. A person who presses `Save` there can think that the route is in the account.
9. **On a phone the title of the saved list is cut** to `Saved in your acco…`.

Points 4, 5, 6 and 8 are defects in all variants. Correct them whatever the owner selects **[agent]**.

## How others do it

Seen on public pages without an account on 2026-12-30, or read in the help centers. "Not confirmed" means that we did not find a source.

| Product | Sign-in and saved routes | Save button | Save without an account | Saved and unsaved state |
| --- | --- | --- | --- | --- |
| [Ride with GPS](https://ridewithgps.com/routes/new) | `Log In` at the top right. Routes are in the [side panel](https://support.ridewithgps.com/hc/en-us/articles/9951381001243) | Large orange `Save` at the bottom of the [left panel](https://support.ridewithgps.com/hc/en-us/articles/4415462488475) | **Seen:** the dialog `Save your route` opens above the planner, with Google, Apple and email. The route stays on the map | No autosave, the help tells people to save often. [`Save as New`](https://support.ridewithgps.com/hc/en-us/articles/4419016103835) makes a copy |
| [komoot](https://www.komoot.com/plan) | `Login or Signup` at the top right. Routes are in [the profile](https://support.komoot.com/hc/en-us/articles/10207935661338) | `Save route` at the top right, also in the header on a phone. Gray until there is a route | Not confirmed | Not confirmed |
| [mapy.com](https://mapy.com/en/turisticka?planovani-trasy) | One entry for both: `Log in to My Mapy` with a star, next to `Search` and `Route` | Green save button in the [planner](https://help.mapy.com/route-planning/tools/) | [Needs a sign-in](https://help.mapy.com/login/); what happens with the route is not confirmed | The save button becomes red after an edit. It offers to save the changes or a new route |
| [CalTopo](https://training.caltopo.com/all_users/share/blank-draft-saved) | Saved maps are in `Your Maps` | Green `Save` on the left, only after the first object | The person signs in, then the save dialog opens and the work continues | A draft is lost when the person leaves, with a warning. A saved map then syncs by itself |
| [OnTheGoMap](https://onthegomap.com/) | One menu: `Save route`, `Open route`, `Sign in` | A row of the menu | Not confirmed | After the first save, edits save by themselves |
| [Gaia GPS](https://help.gaiagps.com/hc/en-us/articles/360006418233) | Folder icon in the left bar | `Save` in the [route editor](https://help.gaiagps.com/hc/en-us/articles/115003640568) | [An account is necessary first](https://help.gaiagps.com/hc/en-us/articles/115003525307) | Not confirmed |
| [AllTrails](https://support.alltrails.com/hc/en-us/articles/37270479773204) | `Saved`, then [`Custom routes & maps`](https://support.alltrails.com/hc/en-us/articles/37270266245524) | `Save` at the end of the editor | Not confirmed | Not confirmed |
| [Strava](https://support.strava.com/en-us/articles/15401971-how-do-i-create-and-manage-routes-on-the-strava-website) | Dashboard, `My Routes` | `Save` in the route builder | Not applicable: the builder needs a subscription | Not confirmed |

[gpx.studio](https://gpx.studio/app) shows no account entry.

What we take from this **[agent]**:

- The eight products use the word `Save` or a clearly marked save button. We found none with only an unlabelled bookmark in a route planner.
- Two products let a person work without an account and ask for the sign-in at the moment of the save (Ride with GPS, CalTopo). Our present flow does the same after the press. Only the button is hard to find.
- The clearest unsaved state is in the save button itself (mapy.com), not in a second row.
- An entry in the corner of the page is common, but these products have a page header or a menu bar. We do not. Two products put the saved routes and the sign-in in one entry (mapy.com, OnTheGoMap).

## Flows

Mock-ups were made on the real map at 1440x900 and 390x844 and given to the owner. They are not in the repository. All flows keep the present sign-in window. After `Save` without an account, the app signs the person in and saves the route, as now.

| Presses | Now | A | B | C | D |
| --- | --- | --- | --- | --- | --- |
| Keep a new route, no account | 3 | 3 | 3 | 3 | 3, then 0 for each next route |
| Open a saved route | 3 | 3 | 2, or 3 for an old route | 2 | 3 |
| Open it on another device | 5 | 4 | 4 | 3 | 4 |
| Save edits | 2 | 2 | 2 | 2 | 1 (`Done`) |
| Sign out | 4 | 4 | 3 | 3 | 4 |

The counts are the same on a computer and on a phone. The first visit is the same as now in A, B and D. In C a person sees the account button at once.

### A. `Save` next to the name, account in the header of `Tracks`

- **Card.** The bookmark becomes a button with a word, in the same place. It has one state at a time: `Save` (light), `Saved` (quiet text with a check mark, not a button), `Save changes` (solid). The amber row goes away. A failed save keeps its red row with `Try again`.
- **Menus.** `...` of the card and the menu of a track get `Save to account`. If the route is saved and has edits, they get `Save changes` and `Save as new route`.
- **Panel `Tracks`.** The row under the list goes away. In the header, after the eye: `Sign in` without an account, `Saved 5` with an account. `Saved 5` opens the present list of saved routes. `Sign in` opens the same list after the sign-in.
- **Texts of storage.** `Only in this browser` shows only without an account. With an account, the bookmark in the row of a track shows which tracks are saved.
- **Page of a route from a link.** Its button becomes `Add to tracks`, and the notice becomes `Route not added` with `Add`. Without this change the person presses `Save` on the page and then sees `Save` again in the card. All flows need this change. We did not make a mock-up of it.
- **List of saved routes.** The title becomes `Saved routes`, thus it fits on a phone. The letter with `Sign out` stays there.
- **Phone.** The header has 5 buttons and one word. It fits at 390 px only without gaps between the buttons and without the bookmark icon before `Saved 5`. At 360 px and with a count of 3 digits we did not check it. `Save changes` cuts a long route name more than now.
- **Cost: S.** `SaveInCard.tsx`, `TrackCard.tsx`, `TrackList.tsx`, `RoutePage.tsx`, the track menus, one line of `controller.ts` (`run`), tests and the specs `account-interface` and `route-page`. No change of the service.
- **Explicit save** stays. `Save as new` moves into a menu, so it is easier to overwrite a route by mistake.
- **Risk.** `Sign in` is not visible while `Tracks` is closed. A person on a new device must open `Tracks`. We accept this: the button `Tracks` is the place where a person looks for routes.

### B. One list

- **Panel `Tracks`.** Under `On the map` there is a section `Saved, not on the map` with the last 3 routes and `All 5 saved routes`. The header has `Sign in` or the letter with `Sign out`.
- **Card.** `Save` stands in the row of actions in the place of `GPX`. `GPX` moves to `...`. States: `Save`, `Saved`, `Save changes`.
- **Phone.** With 3 tracks on the map the panel is about twice as high as in A. It covers the top 60 % of the screen, and the card covers the bottom 15 %. `Save changes` does not fit in the row of actions, so the text there is only `Save`.
- **Cost: M.** Two kinds of rows in one panel, a limit of the height, and the list loads each time the panel opens.
- **Explicit save** stays.
- **Risk.** `GPX` is a main action for people without an account, and it gets one more press. The panel shows routes which the person did not ask for. The owner already rejected one list in [my-routes](my-routes.md).

### C. Account button

- **Map.** A round button stands at the end of the search bar: a person icon without an account, the first letter of the email with an account. It opens the sign-in window or the saved routes.
- **Card.** `Save` is the first and solid button of the row, before `Edit`. States: `Save`, `Saved`, `Save changes`. `GPX` moves to `...`.
- **Panel `Tracks`.** It holds only the tracks on the map.
- **Phone.** The button takes 44 px of about 165 px of the search bar. The hint `Search` fits, but a typed place name has much less space. `Save changes` does not fit, so the text is `Save`.
- **Cost: M.** Search bar, focus and width of the results, two panels with separate buttons.
- **Explicit save** stays.
- **Risk.** A permanent control for an optional function is against the clean interface. A person must know that `Tracks` holds the tracks on the map and the letter holds the saved routes: two places for "my routes".

This is the profile button that the owner asked about. It gives the best way to a saved route (2 presses). It does not help with the second comment: a person who cannot find `Save` in the card does not find it behind a profile button. The present use of the site does not need a permanent button. Look at it again if the account gets more than routes (settings, folders, profiles of friends).

### D. Automatic saving

- **Card.** There is no save button. The line with the numbers ends with `Only in this browser` and `Sign in`, or `Saving…`, or `Saved`.
- **Panel `Tracks`.** The header is the same as in A.
- **Phone.** Without an account the line does not fit and takes a second line.
- **Cost: L.** A queue of saves, offline work, conflicts of two devices, the versions of a route, the limit of 500 routes, a text on the Privacy page.
- **Explicit save** goes away, and `Unsaved changes` with it. This cancels a decision of the owner in [my-routes](my-routes.md).
- **Risk.** Opened files and routes of other people from links go to the account. An experiment changes the saved route at once. Two devices overwrite each other without a question.

A middle way is that of OnTheGoMap and CalTopo: the first save is explicit, then edits save by themselves. It needs no `Save changes`, but it has the risks of the experiment and of two devices.

## Recommendation **[agent]**

Make flow A. It corrects both comments with the smallest change:

- the word `Save` stands in the card, and the card opens by itself after `Done` and for an opened file;
- the row under the list goes away and gives its height back to the map. The tester proposed the same place, next to the eye;
- the word `Save` gets one meaning: the account;
- one button shows one state, so the amber row is not necessary;
- the new device case ends in the saved routes and not in an empty list.

Do not do these things:

- **Do not make `Save` the solid button in the first state.** Most people have no account, and all functions work without one. A solid `Save` next to a solid `Edit` gives the card two main actions. It becomes solid only when edits can be lost for the account.
- **Do not put the sign-in in an icon without a word** next to the eye. That repeats the mistake of the bookmark.
- **Do not add a profile button now**, for the reasons in C.
- **Do not add automatic saving together with this change.** It is a different decision about data, not about a place.
- **Do not show a message about the account after `Done`.** The button in the card is sufficient.

Weak points of this recommendation: we did not test the flows with people. One tester is a small sample. The light `Save` can still be too quiet; the test is to ask two or three new persons to keep a route.

## Decision of the owner

The change is [save-button-with-a-word](../changes/archive/2026-12-30-save-button-with-a-word/design.md).

- Flow A **[owner]**.
- Edits: the button `Save changes`, and `Save as new route` in the menus. No automatic save **[owner]**.
- The page of a route from a link: `Add to tracks` **[owner]**.
- A press on `Saved` does nothing, and the saved routes open after `Sign in` **[agent]**.

Different from the text of flow A: `Save as new route` shows only for a route with edits, and the menu of the card has no `Save to account`, because the button is next to it. The header with `Saved 128` does not fit below 390 px, so there the eye is in `Tracks menu`.

## Questions that the owner got

1. **Which flow?** A (S, recommended). B (M, longer panel). C (M, a permanent button on the map). D (L, new rules for data).
2. **Where is `Save as new` when a route has edits?** In the menu `...` (recommended: no second row, but it is easier to overwrite the original). Or keep the amber row with both buttons (one more row in the card, both choices visible).
3. **Do edits of a saved route save by themselves after the first save?** No (recommended, as now). Yes (M to L: less presses, but experiments change the saved route).
4. **Does a press on `Saved` do something?** Nothing (recommended: it is a state). Or it opens the saved routes, as the filled bookmark does now (free, but the same place then has two actions).
5. **What does the button on the page of a route from a link say?** `Add to tracks` (recommended, S: `Save` then always means the account). Or it stays `Save` (free, but one word has two meanings).
