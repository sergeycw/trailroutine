import {oldestAccountDay} from './usage.js';

const DAY = 24 * 60 * 60 * 1000;

// Better Auth removes an expired record only when someone uses it again. Abandoned ones hold addresses of people and
// clients, so the daily cron deletes them. The actions of accounts have a time limit (the Privacy page of the app names
// it). Accounts, also the closed ones, routes and the sums of the statistics stay. Better Auth stores dates in D1 as ISO
// strings.
export async function cleanUp(db) {
    const now = Date.now();
    const iso = new Date(now).toISOString();
    await db.batch([
        db.prepare('delete from "session" where "expiresAt" < ?').bind(iso),
        db.prepare('delete from "verification" where "expiresAt" < ?').bind(iso),
        db.prepare('delete from "emailQuota" where "expiresAt" < ?').bind(now),
        // no window of src/auth.js is longer than a day
        db.prepare('delete from "rateLimit" where "lastRequest" < ?').bind(now - DAY),
        db.prepare('delete from "accountEvent" where "day" < ?').bind(oldestAccountDay(now)),
    ]);
}
