// The account service: sign-in with Google and with a code by email, the session, sign-out, the closing of the account
// (spec sign-in), the saved routes (spec saved-routes) and the usage statistics (spec usage-statistics). Better Auth does
// the sign-in; this file decides which requests reach it and what goes back. The tables of requests and answers for the
// app are in the designs of the changes add-sign-in, add-account-routes and add-usage-statistics.
import {isEmailAddress} from './address.js';
import {AUTH_PATH, createAuth, googleReady} from './auth.js';
import {cleanUp} from './cleanup.js';
import {clientKey} from './client.js';
import {closeAccount, endSessions} from './closing.js';
import {sendCodeEmail} from './email.js';
import {logGoogleStep, returnResult} from './google-log.js';
import {takeEmail} from './quota.js';
import {
    addRoute,
    deleteRoute,
    listRoutes,
    MAX_ROUTE_BODY_BYTES,
    readRoute,
    renameRoute,
    replaceRoute,
} from './routes.js';
import {countryOf, recordVisit} from './statistics.js';
import {countAccountEvents, countEvents, readEvents} from './usage.js';
import {ACCOUNT_EVENTS, BROWSER_EVENTS} from './usage-events.js';

const MAX_BODY_BYTES = 4096;
const MAX_STATISTICS_BYTES = 512;
const MAX_URL_LENGTH = 2048;
const CODE_PATTERN = /^\d{6}$/u;
const MIN_SECRET_LENGTH = 32;
// The window length of `[[ratelimits]]` in wrangler.toml.
const RETRY_AFTER_SECONDS = '60';
// The account can be closed only in a session younger than this.
const FRESH_SESSION = 24 * 60 * 60 * 1000;
const ROUTES_PATH = '/routes';
const STATISTICS_PATH = '/statistics';
const ROUTE_PATH = /^\/routes\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/u;

// The code of Better Auth → the status and the code for the app.
const ERRORS = {
    INVALID_OTP: [400, 'INVALID_CODE'],
    OTP_EXPIRED: [400, 'CODE_EXPIRED'],
    TOO_MANY_ATTEMPTS: [403, 'TOO_MANY_ATTEMPTS'],
    ACCOUNT_CLOSED: [403, 'ACCOUNT_CLOSED'],
    PROVIDER_NOT_FOUND: [503, 'GOOGLE_UNAVAILABLE'],
};

// A page of the app, or null. The fragment stays: it holds the position of the map.
function sitePage(env, value) {
    if (typeof value !== 'string' || value.length > MAX_URL_LENGTH || !URL.canParse(value)) {
        return null;
    }
    const url = new URL(value);
    return url.origin === env.SITE_ORIGIN && !url.username && !url.password ? url.href : null;
}

function emailAddress(value) {
    return isEmailAddress(value) ? value.toLowerCase() : null;
}

function publicUser(data) {
    return {user: data?.user ? {email: data.user.email} : null};
}

function done() {
    return {ok: true};
}

// The requests of the app that Better Auth answers. body() builds the body for it from the known fields, null means a
// wrong request; answer() builds the answer: Better Auth puts the session key into its own. succeeded() runs before a
// good answer.
const LIBRARY_OPERATIONS = {
    'POST /auth/sign-in/social': {
        body(input, env) {
            const callbackURL = sitePage(env, input.callbackURL);
            const errorCallbackURL = sitePage(env, input.errorCallbackURL);
            return callbackURL && errorCallbackURL ? {provider: 'google', callbackURL, errorCallbackURL} : null;
        },
        refuse: async (env) => (googleReady(env) ? null : 'GOOGLE_UNAVAILABLE'),
        succeeded: () => logGoogleStep('started'),
        answer: (data) => ({url: data.url}),
    },
    'POST /auth/email-otp/send-verification-otp': {
        body(input) {
            const email = emailAddress(input.email);
            return email && {email, type: 'sign-in'};
        },
        refuse: (env, body, client) => takeEmail(env, body.email, client),
        sendsEmail: true,
        answer: done,
    },
    'POST /auth/sign-in/email-otp': {
        body(input) {
            const email = emailAddress(input.email);
            return email && typeof input.otp === 'string' && CODE_PATTERN.test(input.otp)
                ? {email, otp: input.otp}
                : null;
        },
        answer: publicUser,
    },
    'POST /auth/sign-out': {body: () => ({}), answer: done},
};

// The requests that the service answers itself for a signed-in person. run() returns {data} or the {code} of a refusal;
// maxBody is there when it needs the object from the body. A path of a request cannot hold { or }, so only a real id
// leads to {id}.
const ROUTE_OPERATIONS = {
    'GET /routes': {run: (env, {user}) => listRoutes(env.DB, user.id)},
    'POST /routes': {
        maxBody: MAX_ROUTE_BODY_BYTES,
        run: (env, {user}, _id, input) => addRoute(env.DB, user.id, input),
    },
    'GET /routes/{id}': {run: (env, {user}, id) => readRoute(env.DB, user.id, id)},
    'PUT /routes/{id}': {
        maxBody: MAX_ROUTE_BODY_BYTES,
        run: (env, {user}, id, input) => replaceRoute(env.DB, user.id, id, input),
    },
    'PATCH /routes/{id}': {
        maxBody: MAX_BODY_BYTES,
        run: (env, {user}, id, input) => renameRoute(env.DB, user.id, id, input),
    },
    'DELETE /routes/{id}': {run: (env, {user}, id) => deleteRoute(env.DB, user.id, id)},
};

const REFUSAL_STATUS = {
    INVALID_REQUEST: 400,
    NOT_SIGNED_IN: 401,
    ROUTE_NOT_FOUND: 404,
    TOO_MANY_ROUTES: 409,
    STORAGE_FULL: 409,
    ROUTE_TOO_LARGE: 413,
    TOO_MANY_CODES: 429,
    EMAIL_UNAVAILABLE: 503,
    GOOGLE_UNAVAILABLE: 503,
};

function corsHeaders(env) {
    return {
        'Access-Control-Allow-Origin': env.SITE_ORIGIN,
        'Access-Control-Allow-Credentials': 'true',
        'Vary': 'Origin',
        'Cache-Control': 'no-store',
    };
}

function json(env, status, data, cookies = []) {
    const response = Response.json(data, {status, headers: corsHeaders(env)});
    for (const cookie of cookies) {
        response.headers.append('Set-Cookie', cookie);
    }
    return response;
}

function fail(env, status, code, cookies) {
    return json(env, status, {code}, cookies);
}

// The same answer for the limit of Cloudflare and the limits of Better Auth (spec worker-limits).
function tooManyRequests(env, allowed) {
    const headers = {...(allowed ? corsHeaders(env) : {}), 'Retry-After': RETRY_AFTER_SECONDS};
    return new Response('Too many requests\n', {status: 429, headers});
}

function preflight(env) {
    return new Response(null, {
        status: 204,
        headers: {
            ...corsHeaders(env),
            'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
        },
    });
}

// The object from the body, undefined if the body is too long, null if it is not a JSON object.
async function readInput(request, maxBytes) {
    const decoder = new TextDecoder();
    let total = 0;
    let text = '';
    for await (const chunk of request.body ?? []) {
        total += chunk.byteLength;
        if (total > maxBytes) {
            return undefined;
        }
        text += decoder.decode(chunk, {stream: true});
    }
    try {
        const input = JSON.parse(text || '{}');
        return input && typeof input === 'object' && !Array.isArray(input) ? input : null;
    } catch {
        return null;
    }
}

// A new request to Better Auth with only the headers that it needs: the browser name has no way into the database.
function innerRequest(env, request, method, path, body) {
    const headers = new Headers({Origin: env.SITE_ORIGIN});
    for (const name of ['Cookie', 'CF-Connecting-IP']) {
        const value = request.headers.get(name);
        if (value) {
            headers.set(name, value);
        }
    }
    if (body) {
        headers.set('Content-Type', 'application/json');
    }
    return new Request(`${env.SERVICE_URL}${AUTH_PATH}${path}`, {
        method,
        headers,
        body: body && JSON.stringify(body),
    });
}

// The error of Better Auth as the error of the service.
function libraryError(env, status, code) {
    if (status === 429) {
        return tooManyRequests(env, true);
    }
    if (ERRORS[code]) {
        return fail(env, ...ERRORS[code]);
    }
    if (status === 401) {
        return fail(env, 401, 'NOT_SIGNED_IN');
    }
    return status >= 500 ? fail(env, 503, 'UNAVAILABLE') : fail(env, 400, 'INVALID_REQUEST');
}

async function callLibrary(env, request, operation, client) {
    const input = await readInput(request, MAX_BODY_BYTES);
    const body = input && operation.body(input, env);
    if (!body) {
        return fail(env, 400, 'INVALID_REQUEST');
    }
    const refusal = await operation.refuse?.(env, body, client);
    if (refusal) {
        return fail(env, REFUSAL_STATUS[refusal], refusal);
    }
    // Better Auth only logs an error on the way to the send or in it and answers success, so the result is kept here.
    let emailSent = false;
    const sendCode = async (email, code) => {
        emailSent = await sendCodeEmail(env, email, code);
    };
    const path = new URL(request.url).pathname.slice(AUTH_PATH.length);
    const auth = createAuth(env, sendCode, countryOf(request));
    const response = await auth.handler(innerRequest(env, request, 'POST', path, body));
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        return libraryError(env, response.status, data?.code);
    }
    if (operation.sendsEmail && !emailSent) {
        return fail(env, 503, 'EMAIL_UNAVAILABLE');
    }
    operation.succeeded?.();
    return json(env, 200, operation.answer(data), response.headers.getSetCookie());
}

// The Set-Cookie lines that end the session in the browser. Not the sign-out of the library: it has a rate limit, and a
// refusal would leave the cookies.
async function endedCookies(auth) {
    const {sessionToken, sessionData, dontRememberToken} = (await auth.$context).authCookies;
    return [sessionToken, sessionData, dontRememberToken].map(
        ({name, attributes}) =>
            `${name}=; Max-Age=0; Path=${attributes.path}; HttpOnly; SameSite=Lax${attributes.secure ? '; Secure' : ''}`,
    );
}

// Who sends the request: {user, session} are null for nobody and for a closed account, cookies renew the session.
async function identify(env, request) {
    const auth = createAuth(env, () => {});
    const response = await auth.handler(innerRequest(env, request, 'GET', '/get-session'));
    if (!response.ok) {
        throw new Error('the session check failed');
    }
    const data = await response.json();
    const cookies = response.headers.getSetCookie();
    if (!data?.user) {
        return {user: null, session: null, cookies};
    }
    // This session appeared during the closing. It must not wait for the day when the owner opens the account again.
    if (data.user.closedAt) {
        await endSessions(env.DB, data.user.id);
        return {user: null, session: null, cookies: await endedCookies(auth)};
    }
    await recordVisit(env.DB, data.user.id, data.user.lastVisitOn);
    return {user: data.user, session: data.session, cookies};
}

async function whoIsSignedIn(env, request) {
    const person = await identify(env, request);
    return json(env, 200, publicUser(person), person.cookies);
}

async function close(env, request) {
    const {user, session} = await identify(env, request);
    if (!user) {
        return fail(env, 401, 'NOT_SIGNED_IN');
    }
    // the negation also refuses a date that cannot be read
    if (!(Date.now() - Date.parse(session.createdAt) < FRESH_SESSION)) {
        return fail(env, 403, 'SESSION_NOT_FRESH');
    }
    await closeAccount(env.DB, user.id);
    return json(env, 200, done(), await endedCookies(createAuth(env, () => {})));
}

async function callRoutes(env, request, operation, id) {
    const person = await identify(env, request);
    if (!person.user) {
        return fail(env, 401, 'NOT_SIGNED_IN');
    }
    const {cookies} = person;
    let input = null;
    if (operation.maxBody) {
        input = await readInput(request, operation.maxBody);
        if (!input) {
            return input === undefined && operation.maxBody === MAX_ROUTE_BODY_BYTES
                ? fail(env, 413, 'ROUTE_TOO_LARGE', cookies)
                : fail(env, 400, 'INVALID_REQUEST', cookies);
        }
    }
    const {code, status = 200, data} = await operation.run(env, person, id, input);
    return code ? fail(env, REFUSAL_STATUS[code], code, cookies) : json(env, status, data, cookies);
}

function redirect(location, cookies = []) {
    const response = new Response(null, {
        status: 302,
        headers: {'Location': location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'},
    });
    for (const cookie of cookies) {
        response.headers.append('Set-Cookie', cookie);
    }
    return response;
}

function isCallback(request) {
    return request.method === 'GET' && new URL(request.url).pathname === `${AUTH_PATH}/callback/google`;
}

function callbackUnavailable(env) {
    return redirect(`${env.SITE_ORIGIN}/?error=unavailable`);
}

// The return from Google: the browser opens this address itself, so there is no Origin. The state in the signed cookie
// proves that this browser started the sign-in.
async function googleCallback(env, request) {
    const startedAt = Date.now();
    // before the work: a return that never ends leaves this line alone in the log
    logGoogleStep('returned');
    const response = await answerGoogle(env, request);
    logGoogleStep(returnResult(request, response), Date.now() - startedAt);
    return response;
}

async function answerGoogle(env, request) {
    const url = new URL(request.url);
    const query = new URLSearchParams();
    for (const name of ['code', 'state', 'error', 'iss']) {
        const value = url.searchParams.get(name);
        if (value !== null) {
            query.set(name, value);
        }
    }
    const auth = createAuth(env, () => {}, countryOf(request));
    const response = await auth.handler(innerRequest(env, request, 'GET', `/callback/google?${query}`));
    if (response.status === 429) {
        return tooManyRequests(env, false);
    }
    const location = response.headers.get('Location');
    if (!location || !sameOrigin(location, env.SITE_ORIGIN)) {
        return callbackUnavailable(env);
    }
    return redirect(location, response.headers.getSetCookie());
}

function sameOrigin(location, origin) {
    return URL.canParse(location) && new URL(location).origin === origin;
}

// The error of D1 is not in the log: it could hold values of the statement.
async function recordUsage(env, cookies, write) {
    try {
        await write();
    } catch {
        console.error('statistics: the events are not counted');
        return fail(env, 503, 'UNAVAILABLE', cookies);
    }
    return json(env, 200, done(), cookies);
}

// Anybody can call this. It must not look at the cookie or call identify(): the sums say nothing about an account.
async function countForBrowsers(env, request) {
    const events = readEvents(await readInput(request, MAX_STATISTICS_BYTES), BROWSER_EVENTS);
    if (!events) {
        return fail(env, 400, 'INVALID_REQUEST');
    }
    return recordUsage(env, [], () => countEvents(env.DB, events));
}

async function countForAccount(env, request) {
    const events = readEvents(await readInput(request, MAX_STATISTICS_BYTES), ACCOUNT_EVENTS);
    if (!events) {
        return fail(env, 400, 'INVALID_REQUEST');
    }
    const {user, cookies} = await identify(env, request);
    if (!user) {
        return fail(env, 401, 'NOT_SIGNED_IN', cookies);
    }
    return recordUsage(env, cookies, () => countAccountEvents(env.DB, user.id, events));
}

const OWN_OPERATIONS = {
    'GET /auth/get-session': whoIsSignedIn,
    'POST /auth/close-account': close,
    [`POST ${STATISTICS_PATH}`]: countForBrowsers,
    [`POST ${STATISTICS_PATH}/account`]: countForAccount,
};

// The function that answers this request, or null: the app can call only what is in the three tables.
function findOperation(method, path) {
    const id = ROUTE_PATH.exec(path)?.[1];
    const name = `${method} ${id ? '/routes/{id}' : path}`;
    if (Object.hasOwn(OWN_OPERATIONS, name)) {
        return OWN_OPERATIONS[name];
    }
    if (Object.hasOwn(LIBRARY_OPERATIONS, name)) {
        return (env, request, client) => callLibrary(env, request, LIBRARY_OPERATIONS[name], client);
    }
    if (Object.hasOwn(ROUTE_OPERATIONS, name)) {
        return (env, request) => callRoutes(env, request, ROUTE_OPERATIONS[name], id);
    }
    return null;
}

// The routes and the statistics have their own counters: a person who opens many routes can still sign out, and the
// statistics never use up the requests that a person needs.
function limiterFor(env, path) {
    if (path.startsWith(ROUTES_PATH)) {
        return env.ROUTES_LIMITER;
    }
    return path.startsWith(STATISTICS_PATH) ? env.STATISTICS_LIMITER : env.RATE_LIMITER;
}

async function handle(request, env) {
    const url = new URL(request.url);
    const callback = isCallback(request);
    const allowed = request.headers.get('Origin') === env.SITE_ORIGIN;
    if (!allowed && !callback) {
        return new Response('Forbidden\n', {status: 403});
    }
    if (request.method === 'OPTIONS') {
        return preflight(env);
    }
    // Without CF-Connecting-IP (local wrangler dev, tests) the rate is not limited.
    const ip = request.headers.get('CF-Connecting-IP');
    const client = ip && clientKey(ip);
    if (client && !(await limiterFor(env, url.pathname).limit({key: client})).success) {
        return tooManyRequests(env, allowed);
    }
    const operation = callback ? googleCallback : findOperation(request.method, url.pathname);
    if (!operation) {
        return fail(env, 404, 'NOT_FOUND');
    }
    // Without a database Better Auth silently keeps accounts in memory.
    if (!env.DB || (env.BETTER_AUTH_SECRET ?? '').length < MIN_SECRET_LENGTH) {
        return callback ? callbackUnavailable(env) : fail(env, 503, 'UNAVAILABLE');
    }
    return operation(env, request, client);
}

export default {
    async fetch(request, env) {
        try {
            return await handle(request, env);
        } catch (error) {
            console.error(error);
            return isCallback(request) ? callbackUnavailable(env) : fail(env, 503, 'UNAVAILABLE');
        }
    },

    async scheduled(_controller, env) {
        await cleanUp(env.DB);
    },
};
