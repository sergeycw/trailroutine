## Context

The owner compared three variants on a mockup: an eye button in the list header, a three-state checkbox above the rows, and two items in the list menu.

## Goals / Non-Goals

**Goals:** one click hides all tracks.

**Non-Goals:** memory of the earlier set of visible tracks.

## Decisions

- Eye button in the header (owner). The menu items need two clicks. The three-state checkbox needs a new checkbox state and a new header layout.
- The icon follows the list state, not the last click. A user can change one checkbox at any time.
- "Show all" shows each track. A stored set of visible tracks adds a hidden state that the user cannot see.
