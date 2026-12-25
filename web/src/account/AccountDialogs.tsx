import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useAppStore } from '@/state/context';
import type { AccountErrorCode } from './api';
import { useAccount, useAccountState } from './context';
import { SignInDialog } from './SignInDialog';

// Closing an account erases nothing (the owner, 2026-12-25): the texts here and on the Privacy page promise no erasure

function CloseAccountDialog() {
    const account = useAccount();
    const email = useAccountState((state) => state.email);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<AccountErrorCode | null>(null);
    const close = async () => {
        setBusy(true);
        setError(null);
        const code = await account.closeAccount();
        setBusy(false);
        setError(code);
    };
    // the service closes an account only in a session younger than a day
    const old = error === 'SESSION_NOT_FRESH';
    return (
        <Dialog open onOpenChange={(open) => !open && !busy && account.closeDialog()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Delete the account?</DialogTitle>
                    <DialogDescription>
                        The account {email && <b className="break-words font-medium text-foreground">{email} </b>}
                        closes on all your devices. We keep your saved routes: to get them back, write to support.
                    </DialogDescription>
                    <DialogDescription>Tracks in this browser and copied links stay.</DialogDescription>
                </DialogHeader>
                <p role="alert" className="text-destructive text-sm empty:hidden">
                    {old && 'To delete the account, sign in again'}
                    {error === 'OFFLINE' && 'Not deleted, no connection'}
                    {error && !old && error !== 'OFFLINE' && 'Not deleted, try again later'}
                </p>
                <DialogFooter>
                    <Button variant="outline" disabled={busy} onClick={account.closeDialog}>
                        Cancel
                    </Button>
                    {old ? (
                        <Button onClick={() => account.openSignIn({ kind: 'close' })}>Sign in again</Button>
                    ) : (
                        <Button variant="destructive" disabled={busy} aria-busy={busy} onClick={() => void close()}>
                            Delete account
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function ClosedAccountDialog() {
    const account = useAccount();
    const openFeedback = useAppStore((state) => state.setFeedbackOpen);
    return (
        <Dialog open onOpenChange={(open) => !open && account.closeDialog()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>This account is closed</DialogTitle>
                    <DialogDescription>
                        We keep its saved routes. To open the account again, write to support from the same email.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button variant="outline" onClick={account.closeDialog}>
                        Close
                    </Button>
                    <Button
                        onClick={() => {
                            account.closeDialog();
                            openFeedback(true);
                        }}
                    >
                        Write to support
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function AccountDialogs() {
    const dialog = useAccountState((state) => state.dialog);
    if (dialog?.kind === 'sign-in') {
        return <SignInDialog initialError={dialog.error} />;
    }
    if (dialog?.kind === 'close') {
        return <CloseAccountDialog />;
    }
    return dialog?.kind === 'closed' ? <ClosedAccountDialog /> : null;
}
