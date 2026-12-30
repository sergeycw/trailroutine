# Proposal

## Why

A tester (feedback of 2026-12-30) started a sign-in with Google, and it hung. The second attempt was good. The service had no trace of the first attempt, so nobody can tell if the person came back from Google.

## What Changes

- The account service writes a line to its log at each step of a sign-in with Google: the start, the return from Google and the result with its time.
- The lines hold no data of the person and no value from the address of the request.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sign-in`: the log of the steps of a sign-in with Google

## Impact

`workers/account`. The app, the answers of the service and the database do not change.
