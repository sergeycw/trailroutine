## Context

The components come from shadcn. They use `border-input` (#e5e5e5), which is made for a white page. The panels of the app are glass above a map, and the panel color is almost the same as the border color. Measured contrast: 1.05:1 to 1.13:1 on Outdoor, on satellite imagery and on a dark sea.

## Goals / Non-Goals

**Goals:** the user can see a clear checkbox and a clear radio button on each basemap of the catalog, with a contrast of at least 3:1 (WCAG 1.4.11).

**Non-Goals:** a new look of the track list; the borders of the text fields.

## Decisions

- Only the border changes (owner). The owner rejected a white background in the checkbox, an eye icon in the row and a dimmed row of a hidden track.
- The border uses `muted-foreground` (#737373), the gray of the captions. A new color token is not necessary. Measured contrast: 3.9:1 to 4.6:1.
- The change is in the shared components, not in the track list. `All layers` had the same fault.
- `--input` does not change. The text fields also use it, and their fault is different.

## Risks / Trade-offs

- [A custom layer that is fully black makes the glass darker, and the contrast is about 2.5:1 by calculation] → accepted: the catalog has no such basemap, and the border stays visible.
