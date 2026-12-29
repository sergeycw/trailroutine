## 1. Panel and sheet

- [x] 1.1 Make the page a floating glass panel with a fixed row of buttons and a scroll area; set the width, `--page-inset` and `fitPadding` in `layout.ts`. Test: `RoutePagePlace.browser.test.tsx`, «Route next to the page» with «Low window».
- [x] 1.2 Make the sheet of a phone float with the same gaps and corners, not higher than its content. Tests: «Page on a phone», «Short page on a phone».
- [x] 1.3 Add `RouteTitle.tsx`: two lines, a press shows all. Tests: «Long name of a route», «Short name of a route».
- [x] 1.4 Show one block of photos in all windows. Test: `RoutePhotos.browser.test.tsx`, «Many photos».

## 2. Profile

- [x] 2.1 Add the distance ticks to `profile.ts` and draw them in `ProfileGraph.tsx`. Tests: `profile.test.ts` and the browser test «Distance scale».

## 3. Check

- [x] 3.1 Compare screenshots of the app at 1440×900, 1280×640 and 390×844 with the mock-ups: a long name, a short name, with and without photos, satellite imagery.
- [x] 3.2 Run the changed tests (`check-web.yml` runs them in CI), the e2e files `phone`, `route-3d` and `tracks`, the type check, Biome and `openspec validate --all --strict`.
- [x] 3.3 Update `AGENTS.md` and `docs/architecture/`.
