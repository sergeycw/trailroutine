-- The columns are nullable: the previous version of the Worker still runs when this migration goes in. They are also in
-- user.additionalFields of src/auth.js.
-- closedAt: the moment when the person closed the account, in the format of the other dates (ISO); null is open.
alter table "user" add column "closedAt" text;
-- Statistics (src/statistics.js): two letters, and the UTC day YYYY-MM-DD.
alter table "user" add column "country" text;
alter table "user" add column "lastVisitOn" text;

-- nktk is the last column: SQLite reads a row from its start, so the list does not load the long strings. There is no
-- cascade on purpose: a closed account keeps its routes.
create table "route" (
    "id" text not null primary key,
    "userId" text not null references "user" ("id"),
    "name" text not null,
    "size" integer not null,
    "length" integer,
    "ascent" integer,
    "outline" text,
    "createdAt" text not null,
    "savedAt" text not null,
    "nktk" text not null
);

-- Covers the count and the total size of the routes of one account, which every save checks.
create index "route_userId_size_idx" on "route" ("userId", "size");
