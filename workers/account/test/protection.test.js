import {createScheduledController} from 'cloudflare:test';
import {getMigrations} from 'better-auth/db/migration';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {authOptions} from '../src/auth.js';
import {clientKey} from '../src/client.js';
import worker from '../src/index.js';
import {cookies, PAGE, SITE, startService} from './service.js';

const ANNA = 'anna@example.com';
const GOOGLE_ANNA = {
    sub: '1001',
    email: ANNA,
    email_verified: true,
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

describe('Only the app can call the service', () => {
    it.each([
        ['another site', 'https://evil.example'],
        ['a lookalike', 'https://trailroutine.com.evil.example'],
        ['the old address of the site', 'https://nakarte-routing.pages.dev'],
        ['the site over http', 'http://trailroutine.com'],
        ['an opaque origin', 'null'],
        ['no Origin', null],
    ])('Another site: %s', async (_name, origin) => {
        const cookie = await service.signIn(ANNA);
        const requests = [
            ['GET', '/get-session'],
            ['OPTIONS', '/close-account'],
            ['POST', '/sign-out'],
            ['POST', '/close-account'],
            ['POST', '/sign-in/social', {callbackURL: PAGE, errorCallbackURL: PAGE}],
            ['POST', '/email-otp/send-verification-otp', {email: ANNA}],
        ];
        for (const [method, path, body] of requests) {
            const response = await service.call(method, path, {origin, cookie, body});
            expect(response.status).toBe(403);
            expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
        }
        expect(service.emails).toHaveLength(1);
        expect(await service.user(cookie)).toEqual({email: ANNA});
    });

    it.each([
        'https://evil.example/',
        '//evil.example/',
        '/relative',
        'https://trailroutine.com.evil.example/',
        'https://trailroutine.com@evil.example/',
        'https://user:pass@trailroutine.com/',
        'javascript:alert(1)',
        `${SITE}/#${'x'.repeat(2100)}`,
        undefined,
    ])('A foreign return address: %s', async (address) => {
        for (const body of [
            {callbackURL: address, errorCallbackURL: PAGE},
            {callbackURL: PAGE, errorCallbackURL: address},
        ]) {
            const response = await service.call('POST', '/sign-in/social', {body});
            expect(response.status).toBe(400);
            expect(await response.json()).toEqual({code: 'INVALID_REQUEST'});
        }
    });

    it.each([
        ['GET', '/ok'],
        ['GET', '/error'],
        ['GET', '/list-sessions'],
        ['GET', '/sign-out'],
        ['GET', '/callback/github'],
        ['GET', '/callback/google/'],
        ['POST', '/callback/google'],
        ['POST', '/get-session'],
        ['POST', '/update-user'],
        ['POST', '/delete-user'],
        ['GET', '/delete-user/callback'],
        ['GET', '/routes'],
        ['POST', '/change-email'],
        ['POST', '/sign-up/email'],
        ['POST', '/sign-in/email'],
        ['POST', '/link-social'],
        ['POST', '/email-otp/check-verification-otp'],
        ['POST', '/email-otp/request-password-reset'],
        ['POST', '/sign-in/email-otp/'],
        ['POST', '//sign-out'],
    ])('Another operation of the library: %s %s', async (method, path) => {
        const cookie = await service.signIn(ANNA);
        const response = await service.call(method, path, {cookie});
        expect(response.status).toBe(404);
    });

    it('lets the app read the answer', async () => {
        const preflight = await service.call('OPTIONS', '/sign-in/email-otp');
        expect(preflight.status).toBe(204);
        expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
        expect(preflight.headers.get('Access-Control-Allow-Credentials')).toBe('true');
        expect(preflight.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
        const failure = await service.call('POST', '/close-account');
        expect(failure.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    });

    it.each([
        ['not JSON', '{'],
        ['a list', '[]'],
        ['a long body', JSON.stringify({email: ANNA, more: 'x'.repeat(5000)})],
        ['no address', {}],
        ['a list of addresses', {email: [ANNA, 'boris@example.com']}],
        ['two addresses', {email: 'anna@example.com,boris@example.com'}],
        ['a line break', {email: 'anna@example.com\r\nBcc: boris@example.com'}],
        ['a letter that becomes ASCII in lower case', {email: '\u212Aate@example.com'}],
    ])('refuses a wrong body: %s', async (_name, body) => {
        const response = await service.call('POST', '/email-otp/send-verification-otp', {body});
        expect(response.status).toBe(400);
        expect(service.emails).toEqual([]);
    });

    it('takes only the known fields', async () => {
        await service.askCode(ANNA);
        const response = await service.call('POST', '/sign-in/email-otp', {
            body: {email: ANNA, otp: service.lastCode(), name: 'Admin', image: 'x', country: 'XY', closedAt: 'x', id: '1'},
        });
        expect(response.status).toBe(200);
        expect((await service.rows('user'))[0]).toMatchObject({
            name: '',
            image: null,
            country: null,
            closedAt: null,
        });
    });
});

describe('Limits on code emails', () => {
    it('Too many codes for one address', async () => {
        for (let i = 0; i < 5; i++) {
            expect((await service.askCode(ANNA, {ip: `203.0.113.${i}`})).status).toBe(200);
        }
        for (const spelling of [ANNA, 'ANNA@example.com', 'anna+more@example.com']) {
            const response = await service.askCode(spelling, {ip: '203.0.113.9'});
            expect(response.status).toBe(429);
            expect(await response.json()).toEqual({code: 'TOO_MANY_CODES'});
        }
        expect(service.emails).toHaveLength(5);
        // the last code still works: a refused request does not replace it
        expect((await service.enterCode(ANNA, service.lastCode())).status).toBe(200);
    });

    it('sends at most 10 codes a day to one address', async () => {
        for (let hour = 0; hour < 4; hour++) {
            for (let i = 0; i < 5; i++) {
                await service.askCode('a.n.na@gmail.com');
            }
            vi.useFakeTimers({toFake: ['Date'], now: Date.now() + 61 * 60 * 1000});
        }
        expect(service.emails).toHaveLength(10);
        vi.setSystemTime(Date.now() + DAY);
        expect((await service.askCode('anna@gmail.com')).status).toBe(200);
    });

    it('sends at most 20 codes a day to one client', async () => {
        for (let i = 0; i < 25; i++) {
            await service.askCode(`user${i}@example.com`, {ip: `2001:db8:1:2::${i + 1}`});
        }
        expect(service.emails).toHaveLength(20);
    });

    it('sends at most 40 codes a day to one IPv6 /48', async () => {
        for (let i = 0; i < 45; i++) {
            await service.askCode(`user${i}@example.com`, {ip: `2001:db8:1:${i % 5}::1`});
        }
        expect(service.emails).toHaveLength(40);
        expect((await service.askCode('other@example.com', {ip: '2001:db8:2::1'})).status).toBe(200);
    });

    it('parallel requests do not pass the limit', async () => {
        await Promise.all(Array.from({length: 12}, () => service.askCode(ANNA)));
        expect(service.emails).toHaveLength(5);
    });

    it('Daily total is spent', async () => {
        service = await startService({EMAILS_PER_DAY: '2'});
        await service.askCode('a@example.com');
        await service.askCode('b@example.com');
        const response = await service.askCode('c@example.com');
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({code: 'EMAIL_UNAVAILABLE'});
        expect(service.emails).toHaveLength(2);
        const google = await service.call('POST', '/sign-in/social', {
            body: {callbackURL: PAGE, errorCallbackURL: PAGE},
        });
        expect(google.status).toBe(200);
    });

    it('The email did not go out', async () => {
        const send = vi.fn().mockRejectedValue(Object.assign(new Error(ANNA), {code: 'E_SENDER_NOT_VERIFIED'}));
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        service = await startService({EMAIL: {send}});
        const response = await service.askCode(ANNA);
        expect(send).toHaveBeenCalledOnce();
        expect(response.status).toBe(503);
        expect(await response.json()).toEqual({code: 'EMAIL_UNAVAILABLE'});
        expect(log.mock.calls.flat().join()).toContain('E_SENDER_NOT_VERIFIED');
        expect(log.mock.calls.flat().join()).not.toContain(ANNA);
        log.mockRestore();
    });
});

describe('Failures', () => {
    it('does not say that a code went out when it did not get to the send', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        await service.env.DB.exec(
            `create trigger broken before insert on "verification" begin select raise(abort, 'made by the test'); end`,
        );
        const response = await service.askCode(ANNA);
        expect(service.emails).toHaveLength(0);
        expect(response.status).toBe(503);
        log.mockRestore();
    });

    it('returns to the app when the return from Google breaks', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        service.env.RATE_LIMITER = {limit: () => Promise.reject(new Error('down'))};
        const response = await service.call('GET', '/callback/google?code=1&state=1', {
            origin: null,
            ip: '203.0.113.1',
        });
        expect(response.headers.get('Location')).toBe(`${SITE}/?error=unavailable`);
        log.mockRestore();
    });
});

describe('Logs', () => {
    it('hold no value of the request when the return from Google has no cookie', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const start = await service.call('POST', '/sign-in/social', {
            body: {callbackURL: PAGE, errorCallbackURL: PAGE},
        });
        const state = new URL((await start.json()).url).searchParams.get('state');
        await service.call('GET', `/callback/google?code=secret-code&state=${state}`, {origin: null});
        const lines = JSON.stringify(log.mock.calls);
        for (const value of [state, 'secret-code', 'm=8', SITE]) {
            expect(lines).not.toContain(value);
        }
        expect(lines).toContain('auth: ');
        log.mockRestore();
    });

    describe('Steps of a sign-in with Google', () => {
        let log;

        beforeEach(() => {
            log = vi.spyOn(console, 'log').mockImplementation(() => {});
        });

        afterEach(() => {
            log.mockRestore();
        });

        // the time is different in each run
        const steps = () => log.mock.calls.map(([line]) => line.replace(/\d+ ms$/u, 'N ms'));

        it('A finished sign-in', async () => {
            await service.googleSignIn(GOOGLE_ANNA);
            expect(steps()).toEqual([
                'google sign-in: started',
                'google sign-in: returned',
                'google sign-in: finished, N ms',
            ]);
        });

        it('The person does not come back from Google', async () => {
            await service.call('POST', '/sign-in/social', {body: {callbackURL: PAGE, errorCallbackURL: PAGE}});
            expect(steps()).toEqual(['google sign-in: started']);
        });

        it('A refused sign-in', async () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
            await service.googleSignIn({...GOOGLE_ANNA, email_verified: false});
            expect(steps().at(-1)).toBe('google sign-in: failed, email_not_verified, N ms');
            await service.googleSignIn(GOOGLE_ANNA, {query: {error: 'access_denied'}});
            expect(steps().at(-1)).toBe('google sign-in: failed, access_denied, N ms');
            errors.mockRestore();
        });

        it('Text in the address of the return', async () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
            await service.googleSignIn(GOOGLE_ANNA, {query: {error: 'anna_was_here'}});
            expect(steps().at(-1)).toBe('google sign-in: failed, an error from Google, N ms');
            expect(JSON.stringify([log.mock.calls, errors.mock.calls])).not.toContain('anna');
            errors.mockRestore();
        });
    });
});

describe('Request rate', () => {
    it('Guessing from one client', async () => {
        const ip = '198.51.100.1';
        for (let i = 0; i < 10; i++) {
            expect((await service.enterCode(`user${i}@example.com`, '123456', {ip})).status).toBe(400);
        }
        const response = await service.enterCode(ANNA, '123456', {ip, headers: {'X-Forwarded-For': '192.0.2.1'}});
        expect(response.status).toBe(429);
        expect(await response.text()).toBe('Too many requests\n');
        expect(response.headers.get('Retry-After')).toBe('60');
        expect(response.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    });

    it('limits all requests of one client', async () => {
        const statuses = [];
        for (let i = 0; i < 31; i++) {
            statuses.push((await service.call('GET', '/get-session', {ip: '198.51.100.2'})).status);
        }
        expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
        expect(statuses[30]).toBe(429);
    });

    it('parallel requests do not pass the limit of an operation', async () => {
        const ip = '198.51.100.4';
        const responses = await Promise.all(
            Array.from({length: 14}, (_, i) => service.enterCode(`user${i}@example.com`, '123456', {ip})),
        );
        expect(responses.filter(({status}) => status === 400)).toHaveLength(10);
        vi.useFakeTimers({toFake: ['Date'], now: Date.now() + 601 * 1000});
        expect((await service.enterCode(ANNA, '123456', {ip})).status).toBe(400);
    });

    it('counts a whole IPv6 network as one client', () => {
        expect(clientKey('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2');
        expect(clientKey('2001:0db8:0001:0002::7')).toBe('2001:db8:1:2');
        expect(clientKey('2001:db8::1')).toBe('2001:db8:0:0');
        expect(clientKey('::1')).toBe('0:0:0:0');
        expect(clientKey('203.0.113.7')).toBe('203.0.113.7');
    });
});

describe('Stored data', () => {
    it('stores only the address and the Google account number', async () => {
        await service.googleSignIn({
            sub: '1001',
            email: ANNA,
            email_verified: true,
            name: 'Anna Example',
            picture: 'https://example.com/anna.png',
        });
        const [user] = await service.rows('user');
        expect(user).toMatchObject({email: ANNA, name: '', image: null});
        const [account] = await service.rows('account');
        expect(account).toMatchObject({accountId: '1001', accessToken: null, refreshToken: null, idToken: null});
        const [session] = await service.rows('session');
        expect(session).toMatchObject({ipAddress: null, userAgent: null});
    });

    it('Codes in the database', async () => {
        await service.askCode(ANNA);
        const [record] = await service.rows('verification');
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(service.lastCode()));
        const bytes = new Uint8Array(digest);
        expect(record.value).not.toContain(service.lastCode());
        expect(record.value).not.toContain(Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''));
        expect(record.value).not.toContain(btoa(String.fromCharCode(...bytes)).slice(0, 20));
    });

    it('Old records', async () => {
        const cookie = await service.signIn(ANNA);
        await service.askCode('boris@example.com', {ip: '198.51.100.3'});
        await service.enterCode('boris@example.com', '1234567', {ip: '198.51.100.3'});
        await service.enterCode('boris@example.com', '123456', {ip: '198.51.100.3'});
        expect(await service.rows('rateLimit')).not.toEqual([]);
        expect(JSON.stringify(await service.rows('rateLimit'))).not.toContain('198.51.100.3');
        vi.useFakeTimers({toFake: ['Date'], now: Date.now() + DAY + 1000});
        await worker.scheduled(createScheduledController(), service.env);
        expect(await service.rows('verification')).toEqual([]);
        expect(await service.rows('emailQuota')).toEqual([]);
        expect(await service.rows('rateLimit')).toEqual([]);
        expect(await service.user(cookie)).toEqual({email: ANNA});
        vi.setSystemTime(Date.now() + 8 * DAY);
        await worker.scheduled(createScheduledController(), service.env);
        expect(await service.rows('session')).toEqual([]);
        expect(await service.rows('user')).toHaveLength(1);
    });
});

describe('Set-up', () => {
    it('answers UNAVAILABLE without its secret or its database', async () => {
        for (const missing of [{BETTER_AUTH_SECRET: undefined}, {BETTER_AUTH_SECRET: 'short'}, {DB: undefined}]) {
            service = await startService(missing);
            const response = await service.askCode(ANNA);
            expect(response.status).toBe(503);
            expect(await response.json()).toEqual({code: 'UNAVAILABLE'});
            const callback = await service.call('GET', '/callback/google?code=1&state=1', {origin: null});
            expect(callback.headers.get('Location')).toBe(`${SITE}/?error=unavailable`);
        }
    });

    it('the migrations give the tables that the library needs', async () => {
        const {toBeCreated, toBeAdded} = await getMigrations(authOptions(service.env, () => {}));
        expect(toBeCreated).toEqual([]);
        expect(toBeAdded).toEqual([]);
    });

    it('sets no cookie of the service for the whole domain', async () => {
        await service.askCode(ANNA);
        const response = await service.enterCode(ANNA, service.lastCode());
        expect(cookies(response)).not.toBe('');
        expect(response.headers.getSetCookie().join()).not.toMatch(/domain=/iu);
    });
});
