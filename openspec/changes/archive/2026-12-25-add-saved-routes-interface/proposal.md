# Interface of the sign-in and of the saved routes

## Why

The service on `account.trailroutine.com` can sign a person in and keep routes, but the app does not use it. Tracks live only in one browser: another device does not have them, and a cleared browser loses them. This change is PR 3 of `openspec/research/my-routes.md`. The owner approved the screens on 2026-12-25.

## What Changes

- The card of the selected track gets a bookmark. It saves the track in the account, shows «Unsaved changes» after an edit, and shows a failed save with `Try again`.
- A sign-in window with Google and a six-digit email code. It opens only when the person asks for something that needs the account. A save that started before the sign-in completes after it.
- The `Tracks` panel gets the row «Saved in your account» and the list of the saved routes: open, rename, copy a link, delete with `Undo`.
- An account menu: the email, `Sign out`, `Delete account`. The last one closes the account; the data stays and support can restore it.
- A Privacy page at `/privacy`.
- The text «Saved in this browser» becomes «Only in this browser» and does not show for a track that is saved in the account.
- Error reports do not contain the email and the account id.

Without a sign-in the app works as before and sends no request to the account service.

## Capabilities

### New Capabilities

- `account-interface`: the sign-in window, the bookmark, the list of saved routes, the account menu, the closing of the account and the Privacy page.

### Modified Capabilities

- `tracks`: the bookmark in the track card and the text about the storage.
- `clone-monitoring`: no email and no account id in an error report.

## Impact

- `web/src/account/` (new), the track card, the track list, the record of the autosave, the toasts, `main.tsx`, the error reports, the build (a second page `privacy.html`).
- No change in `workers/account`.
- The Google app of the owner is in the Testing state: before the release the owner decides about Production.
