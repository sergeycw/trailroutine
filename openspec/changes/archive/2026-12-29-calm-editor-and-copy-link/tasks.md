## 1. Editor row

- [x] 1.1 Remove the menu «Save track» from `EditPanel.tsx`; keep `TrackExportItems.tsx`
- [x] 1.2 Tests in `RoutePage.browser.test.tsx`: «Download after a new track», «Download after an edit»; remove the tests of the menu
- [x] 1.3 The row on a computer has room for long numbers (`TopBar.tsx`), test «Name and numbers on a computer»

## 2. Button of the link

- [x] 2.1 `systemShareSheet()` gives the sheet only on a phone; the controller gives `shareName` and `sharesBySheet` to the button and to the menu item
- [x] 2.2 Unit test of `systemShareSheet()`; browser tests «Copy the link» and «Share sheet»; the new name in the other browser tests and in `e2e/tracks.spec.ts`

## 3. Documents and check

- [x] 3.1 `AGENTS.md` and `openspec/backlog.md`
- [x] 3.2 Touched tests, typecheck, Biome, e2e of `tracks.spec.ts` (all of them run in `check-web.yml`), screenshots before and after
