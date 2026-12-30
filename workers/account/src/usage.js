// Usage statistics (spec usage-statistics): sums for all browsers and the actions of signed-in people. The two never
// meet: the sums come from a request without a cookie, and nothing in this file may connect them.
import {today} from './statistics.js';

const KEEP_MONTHS = 12;

// The names from the body, or null if one of them is not in the list. A name can be there once: a request says that
// something happened, not how often.
export function readEvents(input, allowed) {
    const events = input?.events;
    if (!Array.isArray(events) || !events.length || new Set(events).size !== events.length) {
        return null;
    }
    return events.every((event) => allowed.includes(event)) ? events : null;
}

export async function countEvents(db, events) {
    const day = today();
    await db.batch(
        events.map((event) =>
            db
                .prepare(
                    `insert into "eventCount" ("day", "event", "count") values (?, ?, 1)
                    on conflict do update set "count" = "count" + 1`,
                )
                .bind(day, event),
        ),
    );
}

// The account can be closed between the check of the session and this write, so the statement looks at it again.
export async function countAccountEvents(db, userId, events) {
    const day = today();
    const now = new Date().toISOString();
    await db.batch(
        events.map((event) =>
            db
                .prepare(
                    `insert into "accountEvent" ("userId", "day", "event", "count", "firstAt")
                    select "id", ?2, ?3, 1, ?4 from "user" where "id" = ?1 and "closedAt" is null
                    on conflict do update set "count" = "count" + 1`,
                )
                .bind(userId, day, event, now),
        ),
    );
}

// The first day that stays in "accountEvent".
export function oldestAccountDay(now) {
    const day = new Date(now);
    day.setUTCMonth(day.getUTCMonth() - KEEP_MONTHS);
    return day.toISOString().slice(0, 10);
}
