# Proposal

## Why

A tester (2026-12-15) drew a few lines to try the editor. The only way out is the check mark, and it keeps the track. After some tries the list had four tracks that nobody needs.

## What Changes

- The editor row has the button «Discard track» next to the check mark during the first edit of a new track. It removes the full track. The notice «Track deleted» with «Undo» gives it back.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `route-editing`: a new requirement about the discard of a new track.

## Impact

`web/src/routing/editing.ts`, `EditPanel.tsx`, `state/store.ts`. No change in links and in the saved data.
