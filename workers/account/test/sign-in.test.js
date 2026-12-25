import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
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

describe('Account deletion', () => {
    it('Deletion', async () => {
        const phone = cookies(await service.googleSignIn(PROFILE));
        const laptop = await service.signIn(ANNA);
        const boris = await service.signIn('boris@example.com');
        const response = await service.call('POST', '/delete-user', {cookie: laptop});
        expect(await response.json()).toEqual({ok: true});
        expect((await service.rows('user')).map((user) => user.email)).toEqual(['boris@example.com']);
        expect(await service.rows('account')).toEqual([]);
        expect(await service.rows('session')).toHaveLength(1);
        expect(await service.user(phone)).toBeNull();
        expect(await service.user(boris)).toEqual({email: 'boris@example.com'});
    });

    it('Old session', async () => {
        const cookie = await service.signIn(ANNA);
        later(2 * DAY);
        // the renewal of the session does not make it fresh
        await service.user(cookie);
        const response = await service.call('POST', '/delete-user', {cookie});
        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({code: 'SESSION_NOT_FRESH'});
        expect(await service.rows('user')).toHaveLength(1);
    });

    it('needs a session', async () => {
        const response = await service.call('POST', '/delete-user');
        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({code: 'NOT_SIGNED_IN'});
    });
});
