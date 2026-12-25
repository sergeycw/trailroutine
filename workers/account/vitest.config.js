import {cloudflareTest, readD1Migrations} from '@cloudflare/vitest-pool-workers';
import {defineConfig} from 'vitest/config';

function base64url(value) {
    return btoa(JSON.stringify(value)).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/[=]/gu, '');
}

// Google in the tests: the code from the callback address is the profile itself in base64url (googleCode), and the token endpoint
// returns it as an ID token. Better Auth takes the token from the answer of Google and does not check its signature.
async function google(request) {
    if (request.url !== 'https://oauth2.googleapis.com/token') {
        return new Response(`unexpected request to ${new URL(request.url).origin}`, {status: 599});
    }
    const code = new URLSearchParams(await request.text()).get('code');
    return Response.json({
        access_token: 'google-access-token',
        refresh_token: 'google-refresh-token',
        expires_in: 3600,
        scope: 'openid email',
        token_type: 'Bearer',
        id_token: `${base64url({alg: 'none'})}.${code}.signature`,
    });
}

export default defineConfig({
    test: {
        // Better Auth throws its answers (a redirect, a wrong code) and catches them a few steps later. workerd reports
        // such a promise as unhandled in between, and so it does with the database error that a test makes on purpose.
        // Every other unhandled error still fails the run.
        onUnhandledError: (error) => error.name !== 'APIError' && !error.message.startsWith('D1_ERROR: made by the test'),
    },
    plugins: [
        cloudflareTest(async () => ({
            wrangler: {configPath: './wrangler.toml'},
            miniflare: {
                outboundService: google,
                bindings: {
                    TEST_MIGRATIONS: await readD1Migrations('./migrations'),
                    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret',
                    GOOGLE_CLIENT_ID: 'test-client',
                    GOOGLE_CLIENT_SECRET: 'test-client-secret',
                },
            },
        })),
    ],
});
