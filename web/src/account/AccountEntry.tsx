import { BookmarkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccount, useAccountState } from './context';

// The way to the saved routes in the header of the track list (design save-button-with-a-word)

export function AccountEntry() {
    const account = useAccount();
    const signedOut = useAccountState((state) => state.status === 'out');
    const count = useAccountState((state) => state.routes?.length ?? 0);
    if (signedOut) {
        return (
            <Button
                variant="ghost"
                size="sm"
                className="text-primary hover:text-primary"
                onClick={() => account.openSignIn({ kind: 'list' })}
            >
                Sign in
            </Button>
        );
    }
    return (
        // on a phone the header has room for the word and three digits (the service keeps 500 routes), not for the icon
        <Button
            variant="ghost"
            size="sm"
            className="text-primary hover:text-primary max-sm:px-1.5"
            onClick={account.openList}
        >
            <BookmarkIcon className="fill-primary max-sm:hidden" />
            Saved
            {count > 0 && <span className="text-muted-foreground tabular-nums">{count}</span>}
        </Button>
    );
}
