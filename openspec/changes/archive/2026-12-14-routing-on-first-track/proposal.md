# Proposal

## Why

The design audit of 2026-12-14 found that a new visitor draws straight lines. Routing is off until the visitor finds the menu «Off», and on a phone the word «Off» is not visible. After the visitor selects an activity, the first route waits 10 to 20 s for the cold start of the engine. The owner decided on 2026-12-14 that Hiking is the default.

## What Changes

- A visitor without a saved selection gets the activity «Hiking».
- «Off» is saved as a selection and stays after a reload. Before, «Off» removed the saved value, and the default would come back.
- The engine starts when the user is about to draw: the pointer or the focus comes to «New track» or «Measure distance», or a line edit starts. At a page load, the engine starts only for an activity that the user selected before.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `routing`: «Выбор активности сохраняется» gets the default activity and the saved «Off».
- `browser-routing-engine`: «Запуск движка при выборе активности» gets the start on the intent to draw.

## Impact

`web/src/routing/activity.ts`, `web/src/routing/editing.ts`, `web/src/TopBar.tsx`. The tests start with routing «Off»: `web/src/test/render-app.tsx` and `web/e2e/fixtures.ts` write the saved «Off» unless the test asks for the first visit.
