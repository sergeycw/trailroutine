import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import {
    app,
    bookmark,
    button,
    EMAIL,
    enterCode,
    mapRows,
    openMapTracks,
    openPageOf,
    openSaved,
    sendCode,
    setupAccount,
    signedInService,
    signInWindow,
    WEST,
    withTrack,
} from '@/test/account-app';
import { FAKE_CODE, fakeAccount } from '@/test/fake-account';
import { newTrack, routePage } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';

// The sign-in and the account menu in App (spec account-interface). Test names are scenarios of the spec.

setupAccount();

describe('Sign-in is optional', () => {
    test('Work without a sign-in', async () => {
        const service = fakeAccount();
        const autosave = memoryAutosave();
        const { map } = await app(service, { autosave });
        await newTrack(map, WEST);
        await button('Done, finish editing').click();
        await expect.element(bookmark()).not.toHaveAttribute('data-saved');
        await cleanup();
        await app(service, { autosave });
        await expect.element(mapRows()).toBeVisible();
        expect(signInWindow().query()).toBeNull();
        expect(service.requests).toEqual([]);
    });

    test('Account service does not respond', async () => {
        const service = fakeAccount();
        service.failures.set('GET /auth/get-session', 'offline');
        await app(service, { ...withTrack, signedIn: true });
        await expect.element(routePage()).toBeVisible();
        await expect.poll(() => service.requests).toEqual(['GET /auth/get-session']);
        // the profile of the page has its own alert: the test network has no elevation API
        expect(page.getByRole('alert').filter({ hasText: 'connection' }).query()).toBeNull();
        expect(signInWindow().query()).toBeNull();
    });
});

describe('Sign-in window', () => {
    test('Save before a sign-in', async () => {
        const service = fakeAccount();
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await expect.element(signInWindow().getByText(`Sent to ${EMAIL}`)).toBeVisible();
        // the sixth digit sends the code
        await enterCode(FAKE_CODE);
        await expect.element(page.getByText('Saved in your account', { exact: true }).first()).toBeVisible();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        expect(signInWindow().query()).toBeNull();
        expect(service.routes.map(({ name }) => name)).toEqual(['Walk']);
        expect(JSON.stringify(localStorage)).not.toContain(EMAIL);
    });

    test('Wrong code', async () => {
        const service = fakeAccount();
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await enterCode('000000');
        await expect.element(page.getByText('Wrong code. 2 attempts left')).toBeVisible();
        await expect.element(page.getByRole('textbox', { name: 'Code' })).toHaveValue('');
        await enterCode('000001');
        await expect.element(page.getByText('Wrong code. 1 attempt left')).toBeVisible();
        await enterCode('000002');
        await expect.element(page.getByText('Wrong code. Send a new code')).toBeVisible();
        await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeDisabled();
    });

    test('Emails are not available', async () => {
        const service = fakeAccount();
        service.failures.set('POST /auth/email-otp/send-verification-otp', { status: 503, code: 'EMAIL_UNAVAILABLE' });
        await app(service, withTrack);
        await bookmark().click();
        await signInWindow().getByRole('textbox', { name: 'Email' }).fill(EMAIL);
        await button('Send code').click();
        await expect.element(page.getByText('Email codes are not available today. Use Google')).toBeVisible();
        await expect.element(button('Send code')).toBeDisabled();
        await expect.element(button('Continue with Google')).toBeEnabled();
        // the disabled button lost the focus: Escape closes the window only, not the page under it
        await userEvent.keyboard('{Escape}');
        await expect.element(signInWindow()).not.toBeInTheDocument();
        await expect.element(bookmark()).toBeVisible();
    });

    test('No network', async () => {
        const service = fakeAccount();
        service.failures.set('POST /auth/email-otp/send-verification-otp', 'offline');
        await app(service, withTrack);
        await bookmark().click();
        await signInWindow().getByRole('textbox', { name: 'Email' }).fill(EMAIL);
        await button('Send code').click();
        await expect.element(page.getByText('No connection. Your track is still in this browser')).toBeVisible();
        service.failures.clear();
        await button('Try again').click();
        await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeVisible();
    });

    test('Another code', async () => {
        const service = fakeAccount();
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await expect.element(page.getByRole('button', { name: /^Send again in 0:5\d$/ })).toBeDisabled();
        const now = Date.now();
        const clock = vi.spyOn(Date, 'now').mockImplementation(() => now + 61_000);
        await button('Send again').click();
        clock.mockRestore();
        await expect
            .poll(() => service.requests.filter((request) => request.endsWith('send-verification-otp')))
            .toHaveLength(2);
    });

    test('Google', async () => {
        const service = fakeAccount();
        const openPage = vi.fn();
        await app(service, { ...withTrack, openPage });
        await bookmark().click();
        await button('Continue with Google').click();
        await expect.poll(() => openPage.mock.calls).toHaveLength(1);
        expect(openPage.mock.calls[0][0]).toMatch(/^https:\/\/accounts\.google\.com\//);
    });

    test('Google does not work', async () => {
        // the open window hides the map from the roles: the list does not open
        await app(fakeAccount(), {
            tracksOpen: false,
            signInReturn: { error: 'access_denied', purpose: { kind: 'list' } },
        });
        await expect
            .element(page.getByText('Google sign-in did not work. Try again or use an email code'))
            .toBeVisible();
    });

    test('Privacy page from the sign-in window', async () => {
        await app(fakeAccount(), withTrack);
        await bookmark().click();
        const link = signInWindow().getByRole('link', { name: 'Privacy' });
        await expect.element(link).toHaveAttribute('href', '/privacy');
        await expect.element(link).toHaveAttribute('target', '_blank');
    });

    test('Sign-in to a closed account', async () => {
        const service = fakeAccount();
        service.closed.add(EMAIL);
        await app(service, withTrack);
        await bookmark().click();
        await sendCode();
        await enterCode(FAKE_CODE);
        await expect.element(page.getByRole('heading', { name: 'This account is closed' })).toBeVisible();
        await button('Write to support').click();
        await expect.element(page.getByRole('dialog').getByRole('textbox', { name: /email/i })).toBeVisible();
        expect(page.getByRole('heading', { name: 'This account is closed' }).query()).toBeNull();
    });
});

describe('Account menu', () => {
    async function openMenu(item: string) {
        await openSaved();
        await button('Account').click();
        await expect.element(page.getByText(EMAIL)).toBeVisible();
        await page.getByRole('menuitem', { name: item }).click();
    }

    test('Sign out', async () => {
        const service = signedInService();
        await app(service, { ...withTrack, signedIn: true });
        await bookmark().click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await openMenu('Sign out');
        await expect.element(page.getByText('Signed out')).toBeVisible();
        await openPageOf('Walk');
        await expect.element(bookmark()).not.toHaveAttribute('data-saved');
        await openMapTracks();
        await expect.element(page.getByTestId('account-row').getByRole('button', { name: 'Sign in' })).toBeVisible();
        await expect.poll(() => mapRows().elements()).toHaveLength(1);
    });

    test('Close the account', async () => {
        const service = signedInService();
        await app(service, { ...withTrack, signedIn: true });
        await openMenu('Delete account');
        const dialog = page.getByRole('dialog');
        await expect.element(dialog).toBeVisible();
        // the owner's rule: the data stays, and no text says that it is erased
        expect(dialog.element().textContent).toMatch(/support/i);
        expect(dialog.element().textContent).not.toMatch(/erase|forever|permanent/i);
        await dialog.getByRole('button', { name: 'Delete account' }).click();
        await expect.element(page.getByText('Account closed')).toBeVisible();
        await openMapTracks();
        await expect.poll(() => mapRows().elements()).toHaveLength(1);
        expect(service.routes).toHaveLength(2);
        expect(service.closed.has(EMAIL)).toBe(true);
    });

    test('Old sign-in', async () => {
        const service = signedInService();
        service.failures.set('POST /auth/close-account', { status: 403, code: 'SESSION_NOT_FRESH' });
        await app(service, { signedIn: true });
        await openMenu('Delete account');
        await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
        await button('Sign in again').click();
        await sendCode();
        await enterCode(FAKE_CODE);
        await expect.element(page.getByRole('heading', { name: 'Delete the account?' })).toBeVisible();
    });
});
