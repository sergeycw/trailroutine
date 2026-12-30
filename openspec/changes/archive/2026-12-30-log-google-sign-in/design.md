# Design

## Context

The start of a sign-in with Google leaves a row in `verification`, and the daily cleanup removes it. A failed return leaves nothing. `invocation_logs` are off, because an address of a request can hold a code.

## Decisions

### Three lines in Workers Logs (owner, 2026-12-30)

`google sign-in: started`, `google sign-in: returned` and `google sign-in: finished, <n> ms` or `google sign-in: failed, <code>, <n> ms`. Cloudflare keeps them for seven days.

- `started` without `returned`: the person did not come back from Google. The cause is at Google, in the network or the choice of the person.
- `returned` without a result: the service did not end its work.
- A result with a large time: the exchange with Google or the database is slow.

A table in D1 was the alternative. It keeps the data longer, but it needs a migration and a cleanup for a rare question.

### No value ties the lines together

Two sign-ins at the same time cannot be told apart. A number for each sign-in would be a value from the request in the log. At the present number of people the time of the lines is sufficient.

### Which codes the log holds

The library copies `error` from the address of the return to its redirect, and anybody can write any text there. For such a return the log holds only `access_denied` (the person cancelled) or `an error from Google`. The other codes come from the library and from the service.
