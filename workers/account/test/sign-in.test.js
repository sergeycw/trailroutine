import {createScheduledController} from 'cloudflare:test';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {reopenSql} from '../reopen-sql.js';
import worker from '../src/index.js';
import {cookies, PAGE, SITE, startService} from './service.js';

const ANNA = 'anna@example.com';
const PROFILE = {
    sub: '1001',
    email: ANNA,
    email_verified: true,
    name: 'Anna Example',
    picture: 'https://example.com/anna.png',
    iss: 'https://accounts.google.com',
    aud: 'test-client',
};
const DAY = 24 * 60 * 60 * 1000;

let service;

beforeEach(async () => {
    service = await startService();
});

afterEach(() => {
    vi.useRealTimers();
});

function later(milliseconds) {
    vi.useFakeTimers({toFake: ['Date'], now: Date.now() + milliseconds});
}

function otherCode(code) {
    return code === '000000' ? '000001' : '000000';
}

describe('Sign-in with Google', () => {
    it('First sign-in with Google', async () => {
        const response = await service.googleSignIn(PROFILE);
        expect(response.status).toBe(302);
        expect(response.headers.get('Location')).toBe(PAGE);
        expect(await service.user(cookies(response))).toEqual({email: ANNA});
    });

    it('asks Google only for the identity and the email', async () => {
        const response = await service.call('POST', '/sign-in/social', {
            body: {callbackURL: PAGE, errorCallbackURL: PAGE, scopes: ['https://www.googleapis.com/auth/drive']},
        });
        const url = new URL((await response.json()).url);
        expect(url.origin).toBe('https://accounts.google.com');
        expect(url.searchParams.get('scope').split(' ').sort()).toEqual(['email', 'openid']);
        expect(url.searchParams.get('redirect_uri')).toBe('https://account.trailroutine.com/auth/callback/google');
    });

    it('Sign-in is cancelled', async () => {
        const response = await service.googleSignIn(PROFILE, {query: {error: 'access_denied'}});
        const location = new URL(response.headers.get('Location'));
        expect(location.origin).toBe(SITE);
        expect(location.searchParams.get('error')).toBe('access_denied');
        expect(location.hash).toBe(new URL(PAGE).hash);
        expect(await service.rows('user')).toEqual([]);
        expect(await service.rows('session')).toEqual([]);
    });

    it('Unverified Google address', async () => {
        const response = await service.googleSignIn({...PROFILE, email_verified: false});
        expect(new URL(response.headers.get('Location')).searchParams.get('error')).toBe('email_not_verified');
        expect(await service.rows('user')).toEqual([]);
        expect(await service.rows('session')).toEqual([]);
    });

    it('The callback comes from another browser', async () => {
        const response = await service.googleSignIn(PROFILE, {cookie: 'other=1'});
        expect(new URL(response.headers.get('Location')).searchParams.get('error')).toBeTruthy();
        expect(await service.rows('session')).toEqual([]);
    });

    it('answers GOOGLE_UNAVAILABLE without the keys of Google', async () => {
        service = await startService({GOOGLE_CLIENT_ID: undefined});
        const response = await service.call('POST', '/sign-in/social', {
            body: {callbackURL: PAGE, errorCallbackURL: PAGE},
        });
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({code: 'GOOGLE_UNAVAILABLE'});
    });
});

describe('Sign-in with a code by email', () => {
    it('Right code', async () => {
        expect((await service.askCode(ANNA)).status).toBe(200);
        expect(service.emails).toHaveLength(1);
        expect(service.emails[0].to).toBe(ANNA);
        const response = await service.enterCode(ANNA, service.lastCode());
        expect(response.status).toBe(200);
        expect(await service.user(cookies(response))).toEqual({email: ANNA});
    });

    it('The code is used again', async () => {
        await service.askCode(ANNA);
        await service.enterCode(ANNA, service.lastCode());
        const response = await service.enterCode(ANNA, service.lastCode());
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({code: 'INVALID_CODE'});
    });

    it('two parallel requests with one code start one session', async () => {
        await service.askCode(ANNA);
        const code = service.lastCode();
        const responses = await Promise.all([service.enterCode(ANNA, code), service.enterCode(ANNA, code)]);
        expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
    });

    it('Three wrong codes', async () => {
        await service.askCode(ANNA);
        const code = service.lastCode();
        for (let i = 0; i < 3; i++) {
            const wrong = await service.enterCode(ANNA, otherCode(code));
            expect(await wrong.json()).toEqual({code: 'INVALID_CODE'});
        }
        const response = await service.enterCode(ANNA, code);
        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({code: 'TOO_MANY_ATTEMPTS'});
        expect(await service.rows('session')).toEqual([]);
    });

    it('parallel wrong codes do not get more attempts', async () => {
        await service.askCode(ANNA);
        const code = service.lastCode();
        await Promise.all(Array.from({length: 10}, () => service.enterCode(ANNA, otherCode(code))));
        expect((await service.enterCode(ANNA, code)).status).not.toBe(200);
    });

    it('Expired code', async () => {
        await service.askCode(ANNA);
        later(5 * 60 * 1000 + 1000);
        const response = await service.enterCode(ANNA, service.lastCode());
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({code: 'CODE_EXPIRED'});
    });

    it('a new code replaces the previous one', async () => {
        await service.askCode(ANNA);
        const first = service.lastCode();
        await service.askCode(ANNA);
        if (first !== service.lastCode()) {
            expect((await service.enterCode(ANNA, first)).status).toBe(400);
        }
        expect((await service.enterCode(ANNA, service.lastCode())).status).toBe(200);
    });

    it('a code of one address does not open another', async () => {
        await service.askCode(ANNA);
        await service.askCode('boris@example.com');
        const code = service.lastCode();
        expect((await service.enterCode(ANNA, code)).status).toBe(400);
    });
});

describe('One address is one account', () => {
    it('A code first, Google later', async () => {
        await service.signIn(ANNA);
        const response = await service.googleSignIn({...PROFILE, email: 'Anna@Example.com'});
        expect(response.headers.get('Location')).toBe(PAGE);
        expect(await service.rows('user')).toHaveLength(1);
        expect(await service.user(cookies(response))).toEqual({email: ANNA});
    });

    it('Google first, a code later', async () => {
        await service.googleSignIn(PROFILE);
        await service.signIn(ANNA);
        expect(await service.rows('user')).toHaveLength(1);
    });

    it('Google with an unverified address does not get into the account of the address', async () => {
        await service.signIn(ANNA);
        const response = await service.googleSignIn({...PROFILE, email_verified: false});
        expect(new URL(response.headers.get('Location')).searchParams.get('error')).toBeTruthy();
        expect(await service.rows('session')).toHaveLength(1);
        expect(await service.rows('account')).toHaveLength(0);
    });
});

// The Kelvin sign (U+212A) is k in lower case.
describe('A look-alike Google address', () => {
    it.each(['\u212Aate@example.com', 'kate@\u212Aite.example.com'])('refuses %s', async (email) => {
        await service.signIn(email.replace('\u212A', 'k'));
        const response = await service.googleSignIn({...PROFILE, email});
        expect(new URL(response.headers.get('Location')).searchParams.get('error')).toBeTruthy();
        expect(await service.rows('session')).toHaveLength(1);
        expect(await service.rows('account')).toHaveLength(0);
    });

    it('is not an address in capital letters', async () => {
        await service.signIn('kate@example.com');
        const response = await service.googleSignIn({...PROFILE, email: 'KATE@example.com'});
        expect(await service.user(cookies(response))).toEqual({email: 'kate@example.com'});
        expect(await service.rows('user')).toHaveLength(1);
    });
});

describe('Session', () => {
    it('Who is signed in', async () => {
        await service.askCode(ANNA);
        const response = await service.enterCode(ANNA, service.lastCode());
        const [session] = await service.rows('session');
        expect(await response.clone().text()).not.toContain(session.token);
        const answer = await service.call('GET', '/get-session', {cookie: cookies(response)});
        expect(await answer.json()).toEqual({user: {email: ANNA}});
        expect(answer.headers.get('Cache-Control')).toBe('no-store');
    });

    it('keeps the session in a cookie of this host that scripts and other sites cannot use', async () => {
        await service.askCode(ANNA);
        const response = await service.enterCode(ANNA, service.lastCode());
        const cookie = response.headers.getSetCookie().find((value) => value.includes('session_token'));
        expect(cookie).toMatch(/^__Secure-/u);
        expect(cookie).toMatch(/; HttpOnly/iu);
        expect(cookie).toMatch(/; Secure/iu);
        expect(cookie).toMatch(/; SameSite=Lax/iu);
        expect(cookie).toMatch(/; Max-Age=604800/iu);
        expect(cookie).not.toMatch(/Domain=/iu);
    });

    it('Nobody is signed in', async () => {
        const cookie = await service.signIn(ANNA);
        expect(await service.user()).toBeNull();
        expect(await service.user(cookie.replace(/=(.)/u, (_, first) => `=${first === 'a' ? 'b' : 'a'}`))).toBeNull();
        later(7 * DAY + 1000);
        expect(await service.user(cookie)).toBeNull();
    });

    it('renews the session once a day', async () => {
        const cookie = await service.signIn(ANNA);
        const [before] = await service.rows('session');
        await service.user(cookie);
        expect((await service.rows('session'))[0].expiresAt).toBe(before.expiresAt);
        later(DAY + 1000);
        await service.user(cookie);
        expect(Date.parse((await service.rows('session'))[0].expiresAt)).toBeGreaterThan(Date.parse(before.expiresAt));
    });

    it('Sign-out', async () => {
        const cookie = await service.signIn(ANNA);
        const response = await service.call('POST', '/sign-out', {cookie});
        expect(response.status).toBe(200);
        expect(response.headers.getSetCookie().join()).toMatch(/session_token=;.*Max-Age=0/iu);
        expect(await service.user(cookie)).toBeNull();
    });
});

describe('Closing an account', () => {
    it('The account is closed', async () => {
        const phone = cookies(await service.googleSignIn(PROFILE));
        const laptop = await service.signIn(ANNA);
        const boris = await service.signIn('boris@example.com');
        const saved = await service.send('POST', '/routes', {cookie: laptop, body: {name: 'Omalo', nktk: 'AAAA'}});
        expect(saved.status).toBe(201);
        const response = await service.call('POST', '/close-account', {cookie: laptop});
        expect(await response.json()).toEqual({ok: true});
        expect(response.headers.getSetCookie().length).toBeGreaterThan(0);
        expect(cookies(response)).toBe('');
        for (const cookie of [phone, laptop]) {
            expect(await service.user(cookie)).toBeNull();
            expect((await service.send('GET', '/routes', {cookie})).status).toBe(401);
        }
        expect(await service.rows('session')).toHaveLength(1);
        expect(await service.user(boris)).toEqual({email: 'boris@example.com'});
        // the data stays, also after the daily cleanup and much later
        later(400 * DAY);
        await worker.scheduled(createScheduledController(), service.env);
        const [anna, other] = await service.rows('user');
        expect(anna).toMatchObject({email: ANNA, closedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/u)});
        expect(other.closedAt).toBeNull();
        expect(await service.rows('account')).toHaveLength(1);
        expect(await service.rows('route')).toHaveLength(1);
    });

    it('Old session', async () => {
        const cookie = await service.signIn(ANNA);
        later(2 * DAY);
        // the renewal of the session does not make it fresh
        await service.user(cookie);
        const response = await service.call('POST', '/close-account', {cookie});
        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({code: 'SESSION_NOT_FRESH'});
        expect(await service.user(cookie)).toEqual({email: ANNA});
        expect((await service.rows('user'))[0].closedAt).toBeNull();
    });

    it('needs a session', async () => {
        const response = await service.call('POST', '/close-account');
        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({code: 'NOT_SIGNED_IN'});
    });

    it.each([
        ['GET', '/auth/get-session', 200],
        ['GET', '/routes', 401],
        ['POST', '/auth/close-account', 401],
    ])('A session that appears during the closing: %s %s', async (method, path, status) => {
        const cookie = await service.signIn(ANNA);
        await service.env.DB.exec(`update "user" set "closedAt" = '2026-12-25T00:00:00.000Z'`);
        // the library renews a session that is older than a day
        later(2 * DAY);
        const response = await service.send(method, path, {cookie});
        expect(response.status).toBe(status);
        expect(await response.text()).not.toContain(ANNA);
        expect(cookies(response)).toBe('');
        expect(await service.rows('session')).toEqual([]);
    });

    it('clears the cookies also after many sign-outs', async () => {
        const ip = '198.51.100.7';
        for (let i = 0; i < 11; i++) {
            await service.call('POST', '/sign-out', {ip});
        }
        const cookie = await service.signIn(ANNA, {ip});
        const response = await service.call('POST', '/close-account', {cookie, ip});
        expect(response.status).toBe(200);
        expect(response.headers.getSetCookie().join('\n')).toMatch(
            /^__Secure-better-auth\.session_token=; Max-Age=0; Path=\/; HttpOnly; SameSite=Lax; Secure$/mu,
        );
    });
});

describe('Sign-in to a closed account', () => {
    const CLOSED = {code: 'ACCOUNT_CLOSED'};

    async function closeAnna(cookie) {
        expect((await service.call('POST', '/close-account', {cookie})).status).toBe(200);
    }

    it('A code by email', async () => {
        await closeAnna(await service.signIn(ANNA));
        // before the right code everything looks as for any other address
        const asked = await service.askCode(ANNA);
        const stranger = await service.askCode('boris@example.com');
        expect([asked.status, await asked.json()]).toEqual([stranger.status, await stranger.json()]);
        await service.askCode(ANNA);
        const wrong = await service.enterCode(ANNA, otherCode(service.lastCode()));
        expect(await wrong.json()).toEqual({code: 'INVALID_CODE'});
        const right = await service.enterCode(ANNA, service.lastCode());
        expect(right.status).toBe(403);
        expect(await right.json()).toEqual(CLOSED);
        expect(cookies(right)).toBe('');
        expect(await service.rows('session')).toEqual([]);
        expect(await service.rows('user')).toHaveLength(1);
        expect((await service.rows('user'))[0].closedAt).not.toBeNull();
    });

    it('Google', async () => {
        await closeAnna(cookies(await service.googleSignIn(PROFILE)));
        const response = await service.googleSignIn(PROFILE);
        const location = new URL(response.headers.get('Location'));
        expect(location.origin).toBe(SITE);
        expect(location.searchParams.get('error')).toBe('ACCOUNT_CLOSED');
        expect(await service.user(cookies(response))).toBeNull();
        expect(await service.rows('session')).toEqual([]);
        expect(await service.rows('user')).toHaveLength(1);
    });

    it('Google that was not joined to the account', async () => {
        await closeAnna(await service.signIn(ANNA));
        const response = await service.googleSignIn(PROFILE);
        expect(new URL(response.headers.get('Location')).searchParams.get('error')).toBe('ACCOUNT_CLOSED');
        expect(await service.rows('account')).toEqual([]);
        expect(await service.rows('user')).toHaveLength(1);
        // an address that Google has not verified proves nothing, so the answer does not name the closing
        const unverified = await service.googleSignIn({...PROFILE, email_verified: false});
        expect(new URL(unverified.headers.get('Location')).searchParams.get('error')).toBe('account_not_linked');
    });

    it('The owner opens the account again', async () => {
        const cookie = await service.signIn(ANNA);
        await service.send('POST', '/routes', {cookie, body: {name: 'Omalo', nktk: 'AAAA'}});
        await closeAnna(cookie);
        // a session that a sign-in added during the closing and that nobody used since then
        const late = await service.signIn('late@example.com');
        await service.env.DB.exec(
            `update "session" set "userId" = (select "id" from "user" where "email" = '${ANNA}')`,
        );
        await service.reopen(ANNA.toUpperCase());
        // no old cookie comes back to life
        expect(await service.user(cookie)).toBeNull();
        expect(await service.user(late)).toBeNull();
        const again = await service.signIn(ANNA);
        expect(await service.user(again)).toEqual({email: ANNA});
        const {routes} = await (await service.send('GET', '/routes', {cookie: again})).json();
        expect(routes.map((route) => route.name)).toEqual(['Omalo']);
    });
});

describe('The command that opens an account again', () => {
    it('changes only the account with this address', async () => {
        const quoted = "o'brien@example.com";
        for (const email of [ANNA, quoted, 'boris@example.com']) {
            const cookie = await service.signIn(email);
            await service.call('POST', '/close-account', {cookie});
        }
        const open = await service.signIn('open@example.com');
        // an address that the sign-in accepts, with SQL inside
        await service.reopen("'or+1--@evil.example");
        expect((await service.rows('user')).filter(({closedAt}) => closedAt)).toHaveLength(3);
        await service.reopen(quoted);
        const closed = (await service.rows('user')).filter(({closedAt}) => closedAt);
        expect(closed.map(({email}) => email).sort()).toEqual([ANNA, 'boris@example.com']);
        // an open account keeps its sessions
        await service.reopen('open@example.com');
        expect(await service.user(open)).toEqual({email: 'open@example.com'});
    });

    it('refuses what is not an address', () => {
        for (const value of [undefined, '', 'anna', "a@example.com'; drop table user; --"]) {
            expect(() => reopenSql(value)).toThrow('not an email address');
        }
    });
});

describe('Account statistics', () => {
    async function account() {
        const [{country, lastVisitOn}] = await service.rows('user');
        return {country, lastVisitOn};
    }

    function day() {
        return new Date().toISOString().slice(0, 10);
    }

    it('A new account', async () => {
        await service.signIn(ANNA, {country: 'GE'});
        expect(await account()).toEqual({country: 'GE', lastVisitOn: day()});
        // a later sign-in from another country does not change it
        await service.signIn(ANNA, {country: 'FR'});
        expect((await account()).country).toBe('GE');
    });

    it('A new account with Google', async () => {
        await service.googleSignIn(PROFILE, {country: 'AM'});
        expect(await account()).toEqual({country: 'AM', lastVisitOn: day()});
    });

    it.each(['XX', 'T1', 'ge', undefined])('The country is unknown: %s', async (country) => {
        await service.signIn(ANNA, {country});
        expect((await account()).country).toBeNull();
    });

    it('One write a day', async () => {
        const cookie = await service.signIn(ANNA);
        await service.env.DB.exec('create table "writes" ("day" text)');
        await service.env.DB.exec(
            'create trigger count_visits after update of "lastVisitOn" on "user" begin insert into "writes" values (new."lastVisitOn"); end',
        );
        await service.user(cookie);
        expect(await service.rows('writes')).toEqual([]);
        later(DAY);
        await Promise.all([service.user(cookie), service.user(cookie), service.send('GET', '/routes', {cookie})]);
        await service.user(cookie);
        expect(await service.rows('writes')).toEqual([{day: day()}]);
        expect((await account()).lastVisitOn).toBe(day());
    });

    it('The visit cannot be recorded', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const cookie = await service.signIn(ANNA);
        await service.env.DB.exec(
            `create trigger broken before update of "lastVisitOn" on "user" begin select raise(abort, 'made by the test'); end`,
        );
        later(DAY);
        expect(await service.user(cookie)).toEqual({email: ANNA});
        expect(log.mock.calls).toEqual([['statistics: the visit is not recorded']]);
        log.mockRestore();
    });
});
