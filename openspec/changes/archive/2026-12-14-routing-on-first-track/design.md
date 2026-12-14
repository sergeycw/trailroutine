# Design

## Context

`loadActivity` returned `null` without a saved value, and `saveActivity(null)` removed the key. The engine started on an activity selection and at a page load with a selected activity (spec `browser-routing-engine`). A tab with a started engine holds 0.3 to 0.5 GB (archive `spike-engine-in-worker`).

## Decisions

- **Hiking is the default [владелец 2026-12-14].** `loadActivity` returns `DEFAULT_ACTIVITY` when neither the own key nor the key of the old client exists.
- **«Off» is an empty string in the own key [агент].** A removed key now means «no selection», and the default would come back after a reload. An unknown identifier is «Off», as before, and an empty string is an unknown identifier. A user who selected «Off» before this change has no key and gets Hiking one time.
- **The default activity does not start the engine at a page load [агент].** A visitor who opens a shared track must not download the runtime and hold its memory. `savedActivity` tells a saved selection from the default, and `warmUp` at the page load checks it. A user with a saved activity keeps the start at the page load.
- **The engine starts on the intent to draw [агент].** `prepare` starts the engine on `pointerenter` and `focus` of «New track» and «Measure distance», and `start` of a line edit calls it too: a touch gives no hover, and a click on a track line starts an edit without these buttons. The start of the engine is idempotent.
- **The ruler follows the activity, as before [агент].** The change `modes-and-ruler` of the audit decides the ruler.
- **Tests start with routing «Off» [агент].** Most tests draw straight lines without a router. `renderApp` and the e2e fixture `network` write the saved «Off» when the key is absent; the option `firstVisit` leaves the storage empty.

## Risks

- The first route of a first visit still waits for the rest of the cold start if the user clicks the map faster than the engine loads. The change `pending-leg-feedback` shows this wait.
