import {keyedHash} from './keyed-hash.js';

// The counter of Better Auth with the same rules and the same table, but with a keyed hash in place of the plain client
// address in the key. One statement counts and checks: a read and a later write would let parallel requests pass.
export function hashedRateLimit(env) {
    return {
        async consume(key, {window, max}) {
            const now = Date.now();
            const row = await env.DB.prepare(
                `insert into "rateLimit" ("id", "key", "count", "lastRequest") values (?1, ?2, 1, ?3)
                on conflict ("key") do update set
                    "count" = case when "lastRequest" <= ?4 then 1 else "count" + 1 end,
                    "lastRequest" = ?3
                where "lastRequest" <= ?4 or "count" < ?5
                returning "count"`,
            )
                .bind(
                    crypto.randomUUID(),
                    await keyedHash(env.BETTER_AUTH_SECRET, 'rate', key),
                    now,
                    now - window * 1000,
                    max,
                )
                .first();
            return row ? {allowed: true, retryAfter: null} : {allowed: false, retryAfter: window};
        },
    };
}
