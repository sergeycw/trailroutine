# Tasks

- [x] 1.1 `web/src/routing/activity.ts`: the default activity, `savedActivity`, «Off» saved as an empty string; unit tests in `activity.test.ts`.
- [x] 1.2 `web/src/routing/editing.ts`: `warmUp` at the page load only for a saved activity, `prepare`, the engine start at the start of a line edit; unit tests in `editing.test.ts`.
- [x] 1.3 `web/src/TopBar.tsx`: «New track» and «Measure distance» call `prepare` on `pointerenter` and `focus`.
- [x] 2.1 `web/src/test/render-app.tsx` and `web/e2e/fixtures.ts`: the tests start with the saved «Off», the option `firstVisit` gives the first visit.
- [x] 2.2 Browser tests «Первый визит» and «„Off“ после перезагрузки» in `RouteEditor.browser.test.tsx`; e2e «Первый визит» and «Наведение на „New track“» in `browser-routing-engine.spec.ts`. `check-web.yml` runs them with `npm test` and `npm run e2e`.
