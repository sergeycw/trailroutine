// The saved routes of an account (spec saved-routes). Every statement names both the route and its account, so a route
// of another person looks the same as a missing one. A function returns {data} or the {code} of a refusal.

// One D1 row holds at most 2,000,000 bytes; the rest is for the other columns.
export const MAX_NKTK_LENGTH = 1_900_000;
// The body also holds the name and the outline, with JSON escapes.
export const MAX_ROUTE_BODY_BYTES = MAX_NKTK_LENGTH + 16_384;
export const MAX_ROUTES = 500;
// One database holds 10 GB for all accounts.
export const MAX_ACCOUNT_SIZE = 50_000_000;
// Without space in the database the sign-in stops too, because it writes sessions. So the saves stop earlier. Many
// accounts of one person could fill the database.
export const MAX_DATABASE_SIZE = 8_000_000_000;
const MAX_NAME_LENGTH = 255;
const MAX_OUTLINE_LENGTH = 1000;
// The alphabet of the `nktk` links, the same as LINK_BODY in workers/tracks/src/index.js.
const NKTK = /^[A-Za-z0-9_\-=/]+$/u;
const PRINTABLE_ASCII = /^[ -~]+$/u;

const LISTED = '"id", "name", "length", "ascent", "outline", "createdAt", "savedAt"';
const OPEN = '(select "closedAt" is null from "user" where "id" = ?1)';

function routeName(value) {
    return typeof value === 'string' &&
        value.trim() !== '' &&
        value.length <= MAX_NAME_LENGTH &&
        value.isWellFormed() &&
        !value.includes('\0')
        ? value
        : null;
}

function isMetres(value) {
    return value === null || (Number.isSafeInteger(value) && value >= 0);
}

function isOutline(value) {
    return (
        value === null ||
        (typeof value === 'string' && value.length <= MAX_OUTLINE_LENGTH && PRINTABLE_ASCII.test(value))
    );
}

// The fields of a route from the body, or the code of a refusal.
function routeFields({name, nktk, length = null, ascent = null, outline = null}) {
    if (typeof nktk === 'string' && nktk.length > MAX_NKTK_LENGTH) {
        return {code: 'ROUTE_TOO_LARGE'};
    }
    const valid =
        routeName(name) !== null &&
        typeof nktk === 'string' &&
        NKTK.test(nktk) &&
        isMetres(length) &&
        isMetres(ascent) &&
        isOutline(outline);
    return valid ? {name, nktk, length, ascent, outline} : {code: 'INVALID_REQUEST'};
}

// D1 tells its size only with an answer to a statement. A few parallel saves can pass the limit: the rest is large.
async function checkDatabaseSize(db) {
    const {meta} = await db.prepare('select 1').run();
    if (meta.size_after > MAX_DATABASE_SIZE) {
        throw new Error('the database is almost full: the service saves no routes');
    }
}

export async function listRoutes(db, userId) {
    const {results} = await db
        .prepare(`select ${LISTED} from "route" where "userId" = ?1 and ${OPEN} order by "savedAt" desc, "id"`)
        .bind(userId)
        .all();
    return {data: {routes: results}};
}

export async function readRoute(db, userId, id) {
    const route = await db
        .prepare(`select ${LISTED}, "nktk" from "route" where "userId" = ?1 and "id" = ?2 and ${OPEN}`)
        .bind(userId, id)
        .first();
    return route ? {data: {route}} : {code: 'ROUTE_NOT_FOUND'};
}

// The limits are inside the statement: parallel saves cannot pass them.
export async function addRoute(db, userId, input) {
    const {code, name, nktk, length, ascent, outline} = routeFields(input);
    if (code) {
        return {code};
    }
    await checkDatabaseSize(db);
    const now = new Date().toISOString();
    const route = await db
        .prepare(
            `insert into "route"
                ("userId", "id", "name", "size", "length", "ascent", "outline", "createdAt", "savedAt", "nktk")
            select ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?9
            where ${OPEN}
                and (select count(*) from "route" where "userId" = ?1) < ?10
                and (select coalesce(sum("size"), 0) from "route" where "userId" = ?1) + ?4 <= ?11
            returning ${LISTED}`,
        )
        .bind(
            userId,
            crypto.randomUUID(),
            name,
            nktk.length,
            length,
            ascent,
            outline,
            now,
            nktk,
            MAX_ROUTES,
            MAX_ACCOUNT_SIZE,
        )
        .first();
    if (route) {
        return {status: 201, data: {route}};
    }
    const usage = await db
        .prepare(`select ${OPEN} as "open", count(*) as "count" from "route" where "userId" = ?1`)
        .bind(userId)
        .first();
    if (!usage.open) {
        return {code: 'NOT_SIGNED_IN'};
    }
    return {code: usage.count >= MAX_ROUTES ? 'TOO_MANY_ROUTES' : 'STORAGE_FULL'};
}

// The last save wins: there is no check that the route changed on another device.
export async function replaceRoute(db, userId, id, input) {
    const {code, name, nktk, length, ascent, outline} = routeFields(input);
    if (code) {
        return {code};
    }
    await checkDatabaseSize(db);
    const route = await db
        .prepare(
            `update "route"
            set "name" = ?3, "size" = ?4, "length" = ?5, "ascent" = ?6, "outline" = ?7, "savedAt" = ?8, "nktk" = ?9
            where "userId" = ?1 and "id" = ?2 and ${OPEN}
                and (select coalesce(sum("size"), 0) from "route" where "userId" = ?1 and "id" <> ?2) + ?4 <= ?10
            returning ${LISTED}`,
        )
        .bind(userId, id, name, nktk.length, length, ascent, outline, new Date().toISOString(), nktk, MAX_ACCOUNT_SIZE)
        .first();
    if (route) {
        return {data: {route}};
    }
    const exists = await db
        .prepare(`select 1 from "route" where "userId" = ?1 and "id" = ?2 and ${OPEN}`)
        .bind(userId, id)
        .first();
    return {code: exists ? 'STORAGE_FULL' : 'ROUTE_NOT_FOUND'};
}

// A new name is not a new save: savedAt stays.
export async function renameRoute(db, userId, id, input) {
    const name = routeName(input.name);
    if (name === null) {
        return {code: 'INVALID_REQUEST'};
    }
    const route = await db
        .prepare(`update "route" set "name" = ?3 where "userId" = ?1 and "id" = ?2 and ${OPEN} returning ${LISTED}`)
        .bind(userId, id, name)
        .first();
    return route ? {data: {route}} : {code: 'ROUTE_NOT_FOUND'};
}

export async function deleteRoute(db, userId, id) {
    const route = await db
        .prepare(`delete from "route" where "userId" = ?1 and "id" = ?2 and ${OPEN} returning "id"`)
        .bind(userId, id)
        .first();
    return route ? {data: {ok: true}} : {code: 'ROUTE_NOT_FOUND'};
}
