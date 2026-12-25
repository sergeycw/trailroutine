## Why

The checkbox of a hidden track cannot be seen. Its border has a contrast of about 1.1:1 with the glass panel, so the user does not know where to click. The clear radio buttons and checkboxes in `All layers` have the same fault.

## What Changes

- The border of a clear checkbox and of a clear radio button gets the gray of the captions.

The background of the controls, the rows of the lists and the borders of the text fields do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: a clear checkbox and a clear radio button have a border that the user can see on the glass.

## Impact

`web/src/components/ui/checkbox.tsx`, `web/src/components/ui/radio-group.tsx` and a browser test. All lists and dialogs with these components get the change.
