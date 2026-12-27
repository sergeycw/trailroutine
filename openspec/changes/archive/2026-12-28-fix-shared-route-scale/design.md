# Design

## Context

The variable `--left-inset` moved the bottom left column of the map to the right by the width of the panel. The reason was the attribution: the panel must not cover it.

## Decisions

- **The panel leaves room at the bottom, the column does not move.** The panel leaves 5.25rem at the bottom: the column is 72 px high, and the gap is 12 px. `--left-inset` is removed. The alternative was to move the column only when the panel is tall. Then the controls jump when the photos or the profile load.

## Risks / Trade-offs

- A tall panel is 72 px shorter. → Its content scrolls, as before.
