# Design

## Context

All components read colors, radii and fonts from the tokens in `web/src/index.css`. A change of the tokens moves most of the interface to the kit without a change of the components. The estimate of the full move has six steps. This change is the first one.

## Decisions

- **Tokens only.** The change has low risk and is easy to revert. The owner sees the look on real maps before the expensive steps.
- **Our sizes stay** (owner 2026-12-28): 36 px buttons and 24 px rows. The kit is larger, and the map needs the space.
- **Glass over a map, solid over imagery** (owner 2026-12-28). `:root[data-imagery]` sets `--glass` to `--card`. The background of a photo is too uneven for glass.
- **`--glass-dense`** is the denser glass of the elevation profile. It is a token now because it must also become solid over imagery.
- **The default track color stays blue** (owner 2026-12-28). Petrol is close to water and forest on the map. Track colors are data of the user, not interface colors.
- **Fonts come from `@fontsource-variable`**, as Geist did before. No request goes to a font host. Both fonts have the OFL 1.1 license and Cyrillic glyphs.
- **Steepness is petrol, light to dark.** One hue with increasing darkness reads as an order and does not compete with the track color.
- **Contrast** on the panel `#fafcfc` and on the muted background `#e6eef0`: text 13.9 and 12.2, muted text 6.1 and 5.3, accent 8.1 and 7.1, destructive 6.1 and 5.3. All are above 4.5.

## Left for the next steps

- Colors outside the tokens: the messenger card (`share-card/draw.ts`), the profile selection on the map (`elevation/style.ts`), `amber-*`, `red-*` and `neutral-*` classes in five components.
- On touch screens the buttons look less round than on a desktop.
- The numbers in the editor row are cut when the time is long («~3 h …»). This was so before this change.
