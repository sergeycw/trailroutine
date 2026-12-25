## Why

Over most buttons and menu items the mouse pointer stays an arrow. Tailwind 4 removed the hand from buttons, and only a few places of the app put it back. The user does not see from the pointer what can be pressed.

## What Changes

- The mouse pointer is a hand over buttons, menu items, checkboxes, radio buttons and the row labels of checkboxes and radio buttons.
- Disabled controls, text fields and the map do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: the mouse pointer shows which control the user can press.

## Impact

`web/src/index.css`, `web/src/components/ui/dropdown-menu.tsx` and a browser test. The classes `cursor-pointer` that the common rule makes unnecessary go away.
