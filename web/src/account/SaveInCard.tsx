import { BookmarkIcon, CheckIcon, LoaderCircleIcon, TriangleAlertIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { Track } from '@/tracks/model';
import { useAccount, useAccountState } from './context';
import { isInAccount } from './controller';
import { hasUnsavedChanges } from './saved-route';
import { saveError } from './texts';

// The save of a route in its card and in the track menus (spec account-interface, «Save a track in the account»,
// «Edits of a saved route», «Failed save»)

export const useInAccount = (track: Track) => useAccountState((state) => isInAccount(track, state));

const useHasChanges = (track: Track) => useInAccount(track) && hasUnsavedChanges(track);

// One place with one state at a time: «Save», «Saved», «Save changes» (design save-button-with-a-word). «Saved» is a
// state and not a button: the way to the saved routes is in the header of the list
export function SaveButton({ track }: { track: Track }) {
    const account = useAccount();
    const saved = useInAccount(track);
    const changed = useHasChanges(track);
    const saving = useAccountState((state) => state.saves[track.id]?.state === 'saving');
    if (saved && !changed && !saving) {
        return (
            <span
                className="flex shrink-0 items-center gap-1 text-[0.8rem] text-muted-foreground"
                role="status"
                data-testid="route-saved"
            >
                <CheckIcon className="size-3.5 text-primary" aria-hidden="true" />
                Saved
            </span>
        );
    }
    return (
        // the button has the target of 44 px for a finger, the pill in it is smaller, and the row keeps its height
        <Button
            size="sm"
            variant="ghost"
            className="-my-0.5 touch:-my-2.5 px-0 hover:bg-transparent"
            aria-busy={saving}
            data-testid="save-route"
            onClick={() => void account.save(track.id)}
        >
            <span
                className={cn(
                    'flex h-7 items-center gap-1 rounded-[inherit] px-2.5 transition-colors',
                    // solid only when the account does not have the edits: most people have no account, and the main
                    // action of the card is Edit
                    saved
                        ? 'bg-primary text-primary-foreground group-hover/button:bg-primary/80'
                        : 'bg-primary/10 text-primary group-hover/button:bg-primary/20',
                )}
            >
                {saving ? <LoaderCircleIcon className="animate-spin" /> : !saved && <BookmarkIcon />}
                {saved ? 'Save changes' : 'Save'}
            </span>
        </Button>
    );
}

export function SaveFailure({ track }: { track: Track }) {
    const account = useAccount();
    const save = useAccountState((state) => state.saves[track.id]);
    if (save?.state !== 'failed') {
        return null;
    }
    return (
        <div
            className="-mx-2 flex min-h-9 shrink-0 items-center gap-1.5 rounded-sm bg-destructive/10 py-0.5 pr-1 pl-2 text-sm"
            role="alert"
        >
            <TriangleAlertIcon className="size-4 shrink-0 text-destructive" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-destructive">{saveError(save.code)}</span>
            <Button size="xs" variant="outline" onClick={() => void account.save(track.id, save.asNew)}>
                Try again
            </Button>
        </div>
    );
}

// without an edit the second route is only a copy of the first one, so the item shows only after an edit
export function SaveAsNewItem({ track }: { track: Track }) {
    const account = useAccount();
    if (!useHasChanges(track)) {
        return null;
    }
    return <DropdownMenuItem onClick={() => void account.save(track.id, true)}>Save as new route</DropdownMenuItem>;
}

// The menu of a row in the track list: a track without its card on the screen has the save here
export function SaveItems({ track }: { track: Track }) {
    const account = useAccount();
    const saved = useInAccount(track);
    const changed = useHasChanges(track);
    return (
        <>
            {(!saved || changed) && (
                <DropdownMenuItem onClick={() => void account.save(track.id)}>
                    {saved ? 'Save changes' : 'Save to account'}
                </DropdownMenuItem>
            )}
            <SaveAsNewItem track={track} />
        </>
    );
}
