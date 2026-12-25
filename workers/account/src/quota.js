import {keyedHash} from './keyed-hash.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const ADDRESS_PER_HOUR = 5;
export const ADDRESS_PER_DAY = 10;
export const CLIENT_PER_DAY = 20;
export const NETWORK_PER_DAY = 40;

// Spellings that lead to one mailbox: letter case, a +tag and, at Gmail, dots. Without this one mailbox could get codes
// without a limit. Only the counter uses this form: the account and the email keep the address as it was typed.
function mailbox(email) {
    const [local, domain] = email.toLowerCase().split('@');
    const name = local.split('+')[0];
    return domain === 'gmail.com' || domain === 'googlemail.com'
        ? `${name.replaceAll('.', '')}@gmail.com`
        : `${name}@${domain}`;
}

// Counts and checks in one statement: a read and a later write would let parallel requests pass the limit. The window
// starts with the first use. No returned row means that the limit is reached.
async function take(db, key, limit, window) {
    const now = Date.now();
    const row = await db
        .prepare(
            `insert into "emailQuota" ("key", "count", "expiresAt") values (?1, 1, ?2)
            on conflict ("key") do update set
                "count" = case when "expiresAt" <= ?3 then 1 else "count" + 1 end,
                "expiresAt" = case when "expiresAt" <= ?3 then ?2 else "expiresAt" end
            where "expiresAt" <= ?3 or "count" < ?4
            returning "count"`,
        )
        .bind(key, now + window, now, limit)
        .first();
    return row !== null;
}

// The /48 of a client with IPv6, null for IPv4. A provider can give one person a whole /48: 65536 client keys.
function network(client) {
    return client.includes(':') ? client.split(':').slice(0, 3).join(':') : null;
}

// Takes one email from every limit: null, or the error code for the app. The common total is the last, so refused
// requests of one client do not spend it for all.
export async function takeEmail(env, email, client) {
    const secret = env.BETTER_AUTH_SECRET;
    if (client) {
        const key = `client:${await keyedHash(secret, 'client', client)}`;
        if (!(await take(env.DB, key, CLIENT_PER_DAY, DAY))) {
            return 'TOO_MANY_CODES';
        }
        const wide = network(client);
        const wideKey = wide && `network:${await keyedHash(secret, 'network', wide)}`;
        if (wideKey && !(await take(env.DB, wideKey, NETWORK_PER_DAY, DAY))) {
            return 'TOO_MANY_CODES';
        }
    }
    const address = await keyedHash(secret, 'mailbox', mailbox(email));
    if (!(await take(env.DB, `address-hour:${address}`, ADDRESS_PER_HOUR, HOUR))) {
        return 'TOO_MANY_CODES';
    }
    if (!(await take(env.DB, `address-day:${address}`, ADDRESS_PER_DAY, DAY))) {
        return 'TOO_MANY_CODES';
    }
    // a missing or broken number stops the emails, not the limit
    const total = Number(env.EMAILS_PER_DAY) || 0;
    if (total < 1 || !(await take(env.DB, 'total', total, DAY))) {
        return 'EMAIL_UNAVAILABLE';
    }
    return null;
}
