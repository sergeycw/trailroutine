import {betterAuth} from 'better-auth';
import {APIError} from 'better-auth/api';
import {emailOTP} from 'better-auth/plugins';
import {isEmailAddress} from './address.js';
import {isClosed} from './closing.js';
import {keyedHash} from './keyed-hash.js';
import {hashedRateLimit} from './rate-limit.js';
import {recordVisit, today} from './statistics.js';

export const AUTH_PATH = '/auth';
const DAY_SECONDS = 24 * 60 * 60;

export function googleReady(env) {
    return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

// We never call Google for the person after sign-in, so its keys are not stored.
async function dropGoogleKeys(account) {
    return {
        data: {
            ...account,
            accessToken: null,
            refreshToken: null,
            idToken: null,
            accessTokenExpiresAt: null,
            refreshTokenExpiresAt: null,
        },
    };
}

// The library puts values of the request into its log lines: the OAuth state, the address of the page with the map
// position and track links. Keep only the fixed start of the message and the error codes.
function logError(_level, message, ...details) {
    const codes = details.map((detail) => detail?.code ?? detail?.name ?? typeof detail);
    console.error(`auth: ${String(message).split(':', 1)[0]}`, ...codes);
}

// Runs after the person has proved who they are, so a stranger cannot learn from the code that a closed account exists.
async function checkGoogleUser(env, {id, emailVerified}) {
    // Google can report an address that it has not verified. An account with it would take the address from its real
    // owner.
    if (!emailVerified) {
        return {error: 'email_not_verified'};
    }
    // The id is there when the account exists, also before the first join of Google to it.
    return id && (await isClosed(env.DB, id)) ? {error: 'ACCOUNT_CLOSED'} : undefined;
}

// Both ways of sign-in end here.
async function startSession(env, session) {
    if (await isClosed(env.DB, session.userId)) {
        throw new APIError('FORBIDDEN', {code: 'ACCOUNT_CLOSED', message: 'The account is closed'});
    }
    await recordVisit(env.DB, session.userId);
    return {data: {...session, ipAddress: null, userAgent: null}};
}

// A column that only the service writes.
const OWN_COLUMN = {type: 'string', required: false, input: false};

// The options of Better Auth. sendCode(email, code) sends the email with a code, country is the country of the request
// for a new account. src/index.js decides which requests
// get here and what goes back: the library has many more endpoints and fields than the service offers.
export function authOptions(env, sendCode, country = null) {
    return {
        baseURL: env.SERVICE_URL,
        basePath: AUTH_PATH,
        secret: env.BETTER_AUTH_SECRET,
        database: env.DB,
        trustedOrigins: [env.SITE_ORIGIN],
        telemetry: {enabled: false},
        onAPIError: {errorURL: `${env.SITE_ORIGIN}/`},
        logger: {level: 'error', log: logError},
        user: {
            // The library erases the account. The service closes it instead: src/closing.js.
            deleteUser: {enabled: false},
            additionalFields: {closedAt: OWN_COLUMN, country: OWN_COLUMN, lastVisitOn: OWN_COLUMN},
            validateUserInfo: ({user}) => checkGoogleUser(env, user),
        },
        session: {
            // no cookieCache: a cached session would live after sign-out and the closing of the account
            expiresIn: 7 * DAY_SECONDS,
            updateAge: DAY_SECONDS,
        },
        account: {
            updateAccountOnSignIn: false,
            // The defaults of the library: Google joins an account with the same address only when both sides have
            // verified it. Do not add google to trustedProviders: this skips the check of the Google side.
            accountLinking: {enabled: true},
        },
        databaseHooks: {
            user: {create: {before: async (user) => ({data: {...user, country, lastVisitOn: today()}})}},
            session: {create: {before: (session) => startSession(env, session)}},
            account: {create: {before: dropGoogleKeys}, update: {before: dropGoogleKeys}},
        },
        socialProviders: googleReady(env)
            ? {
                  google: {
                      clientId: env.GOOGLE_CLIENT_ID,
                      clientSecret: env.GOOGLE_CLIENT_SECRET,
                      disableDefaultScope: true,
                      scope: ['openid', 'email'],
                      prompt: 'select_account',
                      disableIdTokenSignIn: true,
                      // The library puts the address in lower case before validateUserInfo sees it, so a look-alike
                      // address can only be caught here. Without the verified mark the sign-in is refused.
                      mapProfileToUser: ({email}) => ({
                          name: '',
                          image: null,
                          ...(isEmailAddress(email) ? {} : {emailVerified: false}),
                      }),
                  },
              }
            : {},
        plugins: [
            emailOTP({
                otpLength: 6,
                expiresIn: 5 * 60,
                allowedAttempts: 3,
                storeOTP: {hash: (code) => keyedHash(env.BETTER_AUTH_SECRET, 'code', code)},
                sendVerificationOTP: ({email, otp}) => sendCode(email, otp),
            }),
        ],
        rateLimit: {
            enabled: true,
            // in memory every isolate would count from zero
            storage: 'database',
            customStorage: hashedRateLimit(env),
            customRules: {
                '/sign-in/email-otp': {window: 600, max: 10},
                '/sign-in/social': {window: 60, max: 10},
                '/callback/*': {window: 60, max: 10},
                '/sign-out': {window: 60, max: 10},
                // src/quota.js counts these before the library runs
                '/email-otp/send-verification-otp': false,
                // every start of the app asks for the session: the common limit is enough, without a write to D1
                '/get-session': false,
            },
        },
        advanced: {
            // false only for local development over http
            useSecureCookies: env.SERVICE_URL.startsWith('https:'),
            defaultCookieAttributes: {httpOnly: true, sameSite: 'lax'},
            // set by Cloudflare; a client can write any X-Forwarded-For
            ipAddress: {ipAddressHeaders: ['cf-connecting-ip']},
            // the library turns both checks off when it thinks that a test runs it
            disableOriginCheck: false,
            disableCSRFCheck: false,
        },
    };
}

export function createAuth(env, sendCode, country) {
    return betterAuth(authOptions(env, sendCode, country));
}
