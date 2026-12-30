-- Usage statistics (src/usage.js, spec usage-statistics). The days are UTC days YYYY-MM-DD. `without rowid` keeps a row
-- in its primary key, so one event is one written row in D1 and not two.

-- What browsers did, for everybody: only sums. Nothing here can point to a person, a browser or an account.
create table "eventCount" (
    "day" text not null,
    "event" text not null,
    "count" integer not null,
    primary key ("day", "event")
) without rowid;

-- What signed-in people did. firstAt is the time of the first such action of the day (ISO): it gives the order. The
-- daily cleanup deletes old rows, also those of a closed account. There is no cascade, as in "route".
create table "accountEvent" (
    "userId" text not null references "user" ("id"),
    "day" text not null,
    "event" text not null,
    "count" integer not null,
    "firstAt" text not null,
    primary key ("userId", "day", "event")
) without rowid;
