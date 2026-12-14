# Tasks

- [x] 1.1 `web/src/routing/brouter.ts`, `router.ts`: `parseRoute` returns `Route` with `stats`; unit tests in `brouter.test.ts` and `router.test.ts`.
- [x] 1.2 `web/src/routing/line.ts`, `line-tools.ts`, `editor.ts`: `LegStats` on a routed leg and in the markup, `routeStats`, `routeActivity`, `withoutStats`; unit tests in `line.test.ts`, `line-tools.test.ts` and `editor.test.ts`.
- [x] 1.3 `web/src/tracks/nktk.ts`, `nktk.proto`: field 4 of `SegmentRoute`; unit tests in `nktk.test.ts`. `web/src/autosave/saved.ts` keeps the numbers; unit test in `saved.test.ts`.
- [x] 2.1 `web/src/routing/format.ts`: `formatDuration`; unit tests in `format.test.ts`.
- [x] 2.2 `web/src/routing/EditPanel.tsx`, `web/src/elevation/profile-ascent.ts`: the numbers in the editor row; browser tests in `RouteEditor.browser.test.tsx`.
- [x] 2.3 `web/src/tracks/TrackCard.tsx`: the router numbers, the time and the activity in the card; browser tests in `TrackCard.browser.test.tsx`.
- [x] 3.1 `web/src/tracks/auto-name.ts`: `nearestPlace`, `routeName`; unit tests in `auto-name.test.ts`.
- [x] 3.2 `web/src/routing/editing.ts`, `TrackNameInput.tsx`: the name of a new track follows the line; unit tests in `editing.test.ts`.
- [x] 3.3 `web/src/map/places.ts`, `web/src/App.tsx`: the places of the loaded vector tiles; browser test in `RouteEditor.browser.test.tsx`.
- [x] 4.1 `openspec/backlog.md` and `AGENTS.md`: the used fields of the response and the new files. `check-web.yml` runs the tests with `npm test` and `npm run e2e`.
