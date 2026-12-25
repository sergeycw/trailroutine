import {applyD1Migrations, reset} from 'cloudflare:test';
import {env as bindings} from 'cloudflare:workers';
import worker from '../src/index.js';

export const SITE = 'https://trailroutine.com';
export const SERVICE = 'https://account.trailroutine.com';
export const PAGE = `${SITE}/#m=8/42.5/44.5&l=Of`;

export function googleCode(value) {
    // btoa takes Latin-1 only: the other letters go as JSON escapes.
    const json = JSON.stringify(value).replace(
        /[\u0080-\uffff]/gu,
        (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`,
    );
    return btoa(json).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/[=]/gu, '');
}

// A clean database and a list of sent emails for each test.
export async function startService(overrides = {}) {
    await reset();
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS);
    const emails = [];
    const env = {
        ...bindings,
        EMAIL: {
            async send(message) {
                emails.push(message);
            },
        },
        ...overrides,
    };

    // country is what Cloudflare reports for the client.
    async function send(method, path, {body, cookie, ip, country, origin = SITE, headers = {}} = {}) {
        const request = new Request(`${SERVICE}${path}`, {
            method,
            headers: {
                ...(origin ? {Origin: origin} : {}),
                ...(cookie ? {Cookie: cookie} : {}),
                ...(ip ? {'CF-Connecting-IP': ip} : {}),
                ...headers,
            },
            body: ['POST', 'PUT', 'PATCH'].includes(method)
                ? typeof body === 'string'
                    ? body
                    : JSON.stringify(body ?? {})
                : undefined,
            redirect: 'manual',
            ...(country ? {cf: {country}} : {}),
        });
        return worker.fetch(request, env);
    }

    function call(method, path, options) {
        return send(method, `/auth${path}`, options);
    }

    function askCode(email, options) {
        return call('POST', '/email-otp/send-verification-otp', {body: {email}, ...options});
    }

    function lastCode() {
        return /code: (\d{6})/u.exec(emails.at(-1).text)[1];
    }

    function enterCode(email, otp, options) {
        return call('POST', '/sign-in/email-otp', {body: {email, otp}, ...options});
    }

    // The cookie of a new session.
    async function signIn(email, options) {
        await askCode(email, options);
        return cookies(await enterCode(email, lastCode(), options));
    }

    async function user(cookie) {
        const response = await call('GET', '/get-session', {cookie});
        return (await response.json()).user;
    }

    // Start at the app, then the return from Google with this profile.
    async function googleSignIn(profile, {cookie, country, query = {}} = {}) {
        const start = await call('POST', '/sign-in/social', {body: {callbackURL: PAGE, errorCallbackURL: PAGE}});
        const {url} = await start.json();
        const state = new URL(url).searchParams.get('state');
        const params = new URLSearchParams({code: googleCode(profile), state, ...query});
        return call('GET', `/callback/google?${params}`, {cookie: cookie ?? cookies(start), country, origin: null});
    }

    async function rows(table) {
        return (await env.DB.prepare(`select * from "${table}"`).all()).results;
    }

    // What the owner does by hand: the command from the design of the change add-account-routes.
    function reopen(email) {
        return env.DB.prepare(`update "user" set "closedAt" = null where "email" = '${email}'`).run();
    }

    return {env, emails, send, call, reopen, askCode, lastCode, enterCode, signIn, user, googleSignIn, rows};
}

// The Cookie header that a browser would send after this response.
export function cookies(response) {
    return response.headers
        .getSetCookie()
        .filter((cookie) => !/max-age=0/iu.test(cookie))
        .map((cookie) => cookie.split(';')[0])
        .join('; ');
}
