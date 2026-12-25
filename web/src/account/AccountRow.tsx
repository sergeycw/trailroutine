import { BookmarkIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAccount, useAccountState } from './context';

// The row under the tracks of the map: the way to the saved routes, before a sign-in with the reason for it

function RowIcon({ filled = false }: { filled?: boolean }) {
    return (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <BookmarkIcon className={cn('size-4', filled && 'fill-current')} aria-hidden="true" />
        </span>
    );
}

export function AccountRow() {
    const account = useAccount();
    const signedOut = useAccountState((state) => state.status === 'out');
    const count = useAccountState((state) => state.routes?.length ?? null);
    if (signedOut) {
        return (
            <div
                className="mt-1 flex items-center gap-2 border-border/60 border-t px-2.5 pt-2"
                data-testid="account-row"
            >
                <RowIcon />
                <p className="min-w-0 flex-1 text-sm leading-tight">
                    <span className="block font-medium">Save to your account</span>
                    <span className="text-muted-foreground text-xs">Open your routes on any device</span>
                </p>
                <Button size="sm" onClick={() => account.openSignIn({ kind: 'list' })}>
                    Sign in
                </Button>
            </div>
        );
    }
    return (
        <div className="mt-1 border-border/60 border-t px-1.5 pt-1.5" data-testid="account-row">
            <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-muted"
                onClick={account.openList}
            >
                <RowIcon filled />
                <span className="min-w-0 flex-1 text-sm leading-tight">
                    <span className="block font-medium">Saved in your account</span>
                    {count !== null && (
                        <span className="text-muted-foreground text-xs">
                            {count === 0 && 'No routes yet'}
                            {count === 1 && '1 route, on any device'}
                            {count > 1 && `${count} routes, on any device`}
                        </span>
                    )}
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
        </div>
    );
}
