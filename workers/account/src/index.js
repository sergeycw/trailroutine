// The account service (change add-sign-in, spec sign-in): sign-in with Google and with a code by email, the session,
// sign-out and account deletion. Better Auth does the work; this file decides which requests reach it and what goes
// back. The table of requests and answers for the app is in the design of the change.
import {isEmailAddress} from './address.js';
import {AUTH_PATH, createAuth, googleReady} from './auth.js';
import {cleanUp} from './cleanup.js';
import {clientKey} from './client.js';
import {sendCodeEmail} from './email.js';
import {takeEmail} from './quota.js';

const MAX_BODY_BYTES = 4096;
const MAX_URL_LENGTH = 2048;
const CODE_PATTERN = /^\d{6}$/u;
const MIN_SECRET_LENGTH = 32;
// The window length of `[[ratelimits]]` in wrangler.toml.
const RETRY_AFTER_SECONDS = '60';

// The code of Better Auth → the status and the code for the app.
const ERRORS = {
    INVALID_OTP: [400, 'INVALID_CODE'],
    OTP_EXPIRED: [400, 'CODE_EXPIRED'],
    TOO_MANY_ATTEMPTS: [403, 'TOO_MANY_ATTEMPTS'],
    SESSION_EXPIRED: [403, 'SESSION_NOT_FRESH'],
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

// Everything that the app can call. body() builds the body for Better Auth from the known fields, null means a wrong
// request; answer() builds the answer: Better Auth puts the session key into its own.
const OPERATIONS = {
    'GET /get-session': {answer: publicUser},
    'POST /sign-in/social': {
        body(input, env) {
            const callbackURL = sitePage(env, input.callbackURL);
            const errorCallbackURL = sitePage(env, input.errorCallbackURL);
            return callbackURL && errorCallbackURL ? {provider: 'google', callbackURL, errorCallbackURL} : null;
        },
        refuse: async (env) => (googleReady(env) ? null : 'GOOGLE_UNAVAILABLE'),
        answer: (data) => ({url: data.url}),
    },
    'POST /email-otp/send-verification-otp': {
        body(input) {
            const email = emailAddress(input.email);
            return email && {email, type: 'sign-in'};
        },
        refuse: (env, body, client) => takeEmail(env, body.email, client),
        sendsEmail: true,
        answer: done,
    },
    'POST /sign-in/email-otp': {
        body(input) {
            const email = emailAddress(input.email);
            return email && typeof input.otp === 'string' && CODE_PATTERN.test(input.otp)
                ? {email, otp: input.otp}
                : null;
        },
        answer: publicUser,
    },
    'POST /sign-out': {body: () => ({}), answer: done},
    'POST /delete-user': {body: () => ({}), answer: done},
};

const REFUSAL_STATUS = {TOO_MANY_CODES: 429, EMAIL_UNAVAILABLE: 503, GOOGLE_UNAVAILABLE: 503};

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

function fail(env, status, code) {
    return json(env, status, {code});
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
            'Access-Control-Allow-Methods': 'GET, POST',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
        },
    });
}

// The object from the body, null if the body is too long or is not a JSON object.
async function readInput(request) {
    const decoder = new TextDecoder();
    let total = 0;
    let text = '';
    for await (const chunk of request.body ?? []) {
        total += chunk.byteLength;
        if (total > MAX_BODY_BYTES) {
            return null;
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
function innerRequest(env, request, path, body) {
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
        method: request.method,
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

async function callOperation(env, request, path, operation, client) {
    let body = null;
    if (operation.body) {
        const input = await readInput(request);
        body = input && operation.body(input, env);
        if (!body) {
            return fail(env, 400, 'INVALID_REQUEST');
        }
    }
    const refusal = await operation.refuse?.(env, body, client);
    if (refusal) {
        return fail(env, REFUSAL_STATUS[refusal], refusal);
    }
    // Better Auth only logs an error on the way to the send or in it and answers success, so the result is kept here.
    let emailSent = false;
    const auth = createAuth(env, async (email, code) => {
        emailSent = await sendCodeEmail(env, email, code);
    });
    const response = await auth.handler(innerRequest(env, request, path, body));
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        return libraryError(env, response.status, data?.code);
    }
    if (operation.sendsEmail && !emailSent) {
        return fail(env, 503, 'EMAIL_UNAVAILABLE');
    }
    return json(env, 200, operation.answer(data), response.headers.getSetCookie());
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
async function googleCallback(env, request, url) {
    const query = new URLSearchParams();
    for (const name of ['code', 'state', 'error', 'iss']) {
        const value = url.searchParams.get(name);
        if (value !== null) {
            query.set(name, value);
        }
    }
    const response = await createAuth(env, () => {}).handler(innerRequest(env, request, `/callback/google?${query}`));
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

async function handle(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.startsWith(`${AUTH_PATH}/`) ? url.pathname.slice(AUTH_PATH.length) : '';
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
    if (client && !(await env.RATE_LIMITER.limit({key: client})).success) {
        return tooManyRequests(env, allowed);
    }
    const operation = Object.hasOwn(OPERATIONS, `${request.method} ${path}`)
        ? OPERATIONS[`${request.method} ${path}`]
        : null;
    if (!operation && !callback) {
        return fail(env, 404, 'NOT_FOUND');
    }
    // Without a database Better Auth silently keeps accounts in memory.
    if (!env.DB || (env.BETTER_AUTH_SECRET ?? '').length < MIN_SECRET_LENGTH) {
        return callback ? callbackUnavailable(env) : fail(env, 503, 'UNAVAILABLE');
    }
    return callback ? googleCallback(env, request, url) : callOperation(env, request, path, operation, client);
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
