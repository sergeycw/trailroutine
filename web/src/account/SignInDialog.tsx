import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { AccountErrorCode } from './api';
import { useAccount, useAccountState } from './context';
import type { SignInError } from './controller';

// The sign-in window (spec account-interface, «Sign-in window»): Google or a code from an email. There is no password

const CODE_LENGTH = 6;
// the limits of the service (workers/account): three attempts for a code, a new code once a minute
const ATTEMPTS = 3;
const RESEND_SECONDS = 60;

const ERRORS: Partial<Record<SignInError, string>> = {
    OFFLINE: 'No connection. Your track is still in this browser',
    EMAIL_UNAVAILABLE: 'Email codes are not available today. Use Google',
    GOOGLE_UNAVAILABLE: 'Google sign-in is not available. Use an email code',
    GOOGLE_FAILED: 'Google sign-in did not work. Try again or use an email code',
    TOO_MANY_CODES: 'Too many codes for this email today. Use Google or try tomorrow',
    TOO_MANY_ATTEMPTS: 'Too many wrong codes. Send a new code',
    CODE_EXPIRED: 'This code is too old. Send a new code',
    RATE_LIMITED: 'Too many requests. Wait a minute',
    INVALID_REQUEST: 'Check the email address',
};
const errorText = (code: SignInError) => ERRORS[code] ?? 'Sign-in does not work now. Try again later';

function GoogleLogo() {
    return (
        <svg viewBox="0 0 48 48" className="size-4" aria-hidden="true">
            <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
        </svg>
    );
}

function ErrorLine({ id, children }: { id: string; children: string | null }) {
    return (
        <p id={id} role="alert" className="text-destructive text-sm empty:hidden">
            {children}
        </p>
    );
}

interface EmailStepProps {
    email: string;
    initialError: SignInError | null;
    onEmail: (email: string) => void;
    onSent: () => void;
}

function EmailStep({ email, initialError, onEmail, onSent }: EmailStepProps) {
    const account = useAccount();
    const leaving = useAccountState((state) => state.leaving);
    const [error, setError] = useState<SignInError | null>(initialError);
    // the action that «Try again» repeats
    const [failed, setFailed] = useState<'google' | 'code' | null>(null);
    const [sending, setSending] = useState(false);
    const errorId = useId();
    const busy = sending || leaving;

    const google = async () => {
        setError(null);
        const code = await account.signInWithGoogle();
        setError(code);
        setFailed('google');
    };
    const send = async () => {
        setSending(true);
        setError(null);
        const code = await account.sendCode(email.trim());
        setSending(false);
        if (code === null) {
            onSent();
            return;
        }
        setError(code);
        setFailed('code');
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!busy) {
            void send();
        }
    };
    const offline = error === 'OFFLINE';
    return (
        <>
            <Button
                variant="outline"
                size="lg"
                className="w-full"
                disabled={busy}
                aria-busy={leaving}
                onClick={() => void google()}
            >
                <GoogleLogo />
                Continue with Google
            </Button>
            <div className="flex items-center gap-3 text-muted-foreground text-xs">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
            </div>
            <form className="flex flex-col gap-3" onSubmit={submit}>
                <Input
                    type="email"
                    required
                    autoComplete="email"
                    aria-label="Email"
                    placeholder="Email"
                    maxLength={254}
                    aria-describedby={errorId}
                    aria-invalid={error === 'INVALID_REQUEST' || undefined}
                    value={email}
                    onChange={(event) => onEmail(event.target.value)}
                />
                <ErrorLine id={errorId}>{error && errorText(error)}</ErrorLine>
                {offline && failed === 'google' ? (
                    <Button type="button" size="lg" disabled={busy} onClick={() => void google()}>
                        Try again
                    </Button>
                ) : (
                    <Button
                        type="submit"
                        size="lg"
                        disabled={busy || error === 'EMAIL_UNAVAILABLE'}
                        aria-busy={sending}
                    >
                        {offline && failed === 'code' ? 'Try again' : 'Send code'}
                    </Button>
                )}
            </form>
            <p className="text-center text-muted-foreground text-xs">
                Everything else works without an account ·{' '}
                <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-2">
                    Privacy
                </a>
            </p>
        </>
    );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function CodeStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
    const account = useAccount();
    const [code, setCode] = useState('');
    const [error, setError] = useState<AccountErrorCode | null>(null);
    const [wrong, setWrong] = useState(0);
    const [busy, setBusy] = useState(false);
    const [sentAt, setSentAt] = useState(() => Date.now());
    const [now, setNow] = useState(sentAt);
    const input = useRef<HTMLInputElement>(null);
    const errorId = useId();
    const left = Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000));
    const waiting = left > 0;
    // the service takes no more attempts for this code
    const dead = wrong >= ATTEMPTS || error === 'TOO_MANY_ATTEMPTS' || error === 'CODE_EXPIRED';

    useEffect(() => {
        if (!waiting) {
            return;
        }
        const timer = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(timer);
    }, [waiting]);
    // a disabled field loses the focus: the next digits must go into it
    useEffect(() => {
        if (!busy && !dead) {
            input.current?.focus();
        }
    }, [busy, dead]);

    const check = async (value: string) => {
        setBusy(true);
        setError(null);
        const failure = await account.signIn(email, value);
        setBusy(false);
        if (failure === null) {
            return;
        }
        setError(failure);
        if (failure === 'INVALID_CODE') {
            setWrong((count) => count + 1);
        }
        if (failure !== 'OFFLINE') {
            setCode('');
        }
    };
    const change = (text: string) => {
        const digits = text.replace(/\D/gu, '').slice(0, CODE_LENGTH);
        setCode(digits);
        if (digits.length === CODE_LENGTH && digits !== code) {
            void check(digits);
        }
    };
    const resend = async () => {
        setBusy(true);
        setError(null);
        const failure = await account.sendCode(email);
        setBusy(false);
        if (failure !== null) {
            setError(failure);
            return;
        }
        setCode('');
        setWrong(0);
        setSentAt(Date.now());
        setNow(Date.now());
    };

    let message = error && errorText(error);
    if (error === 'INVALID_CODE') {
        const rest = ATTEMPTS - wrong;
        message = 'Wrong code. Send a new code';
        if (rest > 0) {
            message = `Wrong code. ${rest} ${rest === 1 ? 'attempt' : 'attempts'} left`;
        }
    }
    return (
        <>
            <p className="-mt-2 break-words text-muted-foreground">Sent to {email}</p>
            {/* one field under six boxes: a paste and the code suggestion of the phone fill it at once */}
            <div className="relative">
                <input
                    ref={input}
                    className="absolute inset-0 z-10 w-full cursor-text rounded-lg bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
                    aria-label="Code"
                    aria-describedby={errorId}
                    aria-invalid={error === 'INVALID_CODE' || undefined}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    disabled={busy || dead}
                    value={code}
                    onChange={(event) => change(event.target.value)}
                />
                <div className="peer flex justify-between gap-2" aria-hidden="true">
                    {Array.from({ length: CODE_LENGTH }, (_, index) => (
                        <span
                            // biome-ignore lint/suspicious/noArrayIndexKey: the boxes have no other identity
                            key={index}
                            className={cn(
                                'flex h-11 flex-1 items-center justify-center rounded-lg border border-input font-medium text-lg tabular-nums',
                                index === code.length && !dead && !busy && 'border-ring ring-3 ring-ring/50',
                                error === 'INVALID_CODE' && 'border-destructive',
                                (busy || dead) && 'opacity-50',
                            )}
                        >
                            {code[index]}
                        </span>
                    ))}
                </div>
            </div>
            <ErrorLine id={errorId}>{message}</ErrorLine>
            {error === 'OFFLINE' && code.length === CODE_LENGTH && (
                <Button size="lg" disabled={busy} onClick={() => void check(code)}>
                    Try again
                </Button>
            )}
            <div className="flex items-center justify-between">
                <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-2 text-primary"
                    disabled={busy}
                    onClick={onChangeEmail}
                >
                    Change email
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    className="-mr-2 tabular-nums"
                    disabled={busy || waiting}
                    onClick={() => void resend()}
                >
                    {waiting ? `Send again in ${clock(left)}` : 'Send again'}
                </Button>
            </div>
        </>
    );
}

export function SignInDialog({ initialError }: { initialError: SignInError | null }) {
    const account = useAccount();
    const [email, setEmail] = useState('');
    const [codeSent, setCodeSent] = useState(false);
    return (
        <Dialog open onOpenChange={(open) => !open && account.closeDialog()}>
            <DialogContent data-testid="sign-in">
                <DialogHeader>
                    <DialogTitle>{codeSent ? 'Enter the code' : 'Sign in to save routes'}</DialogTitle>
                </DialogHeader>
                {codeSent ? (
                    <CodeStep email={email.trim()} onChangeEmail={() => setCodeSent(false)} />
                ) : (
                    <EmailStep
                        email={email}
                        initialError={initialError}
                        onEmail={setEmail}
                        onSent={() => setCodeSent(true)}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
