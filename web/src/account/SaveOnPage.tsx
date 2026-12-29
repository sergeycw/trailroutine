import { BookmarkIcon, LoaderCircleIcon, TriangleAlertIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import type { Track } from '@/tracks/model';
import { useAccount, useAccountState } from './context';
import { isInAccount } from './controller';
import { hasUnsavedChanges } from './saved-route';
import { saveError } from './texts';

// The save of a route on its page (spec account-interface, «Save a track in the account», «Unsaved
// changes», «Failed save»)

export const useInAccount = (track: Track) => useAccountState((state) => isInAccount(track, state));

// labelled: the main button of a route that came by a link (RoutePage.tsx)
export function SaveBookmark({
    track,
    labelled = false,
    className,
}: {
    track: Track;
    labelled?: boolean;
    className?: string;
}) {
    const account = useAccount();
    const saved = useInAccount(track);
    const saving = useAccountState((state) => state.saves[track.id]?.state === 'saving');
    const label = saved ? 'Saved in your account' : 'Save to your account';
    const press = () => (saved ? account.openList() : void account.save(track.id));
    return (
        <LabelTooltip label={label} side="bottom">
            <Button
                variant={labelled ? 'default' : 'secondary'}
                size={labelled ? 'default' : 'icon'}
                className={className}
                aria-label={label}
                aria-busy={saving}
                data-testid="save-bookmark"
                data-saved={saved || undefined}
                onClick={() => !saving && press()}
            >
                {saving ? (
                    <LoaderCircleIcon className="animate-spin" />
                ) : (
                    <BookmarkIcon className={saved ? 'fill-current' : undefined} />
                )}
                {labelled && 'Save'}
            </Button>
        </LabelTooltip>
    );
}

export function SaveRow({ track }: { track: Track }) {
    const account = useAccount();
    const saved = useInAccount(track);
    const save = useAccountState((state) => state.saves[track.id]);
    if (save?.state === 'failed') {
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
    if (!saved || !hasUnsavedChanges(track)) {
        return null;
    }
    const saving = save?.state === 'saving';
    return (
        <div
            className="-mx-2 flex min-h-9 shrink-0 items-center gap-1 rounded-sm bg-amber-500/15 py-0.5 pr-1 pl-2 text-sm"
            data-testid="unsaved-changes"
        >
            <span className="mr-0.5 size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
                Unsaved<span className="max-sm:sr-only"> changes</span>
            </span>
            <Button size="xs" variant="ghost" disabled={saving} onClick={() => void account.save(track.id, true)}>
                Save as new
            </Button>
            <Button size="xs" disabled={saving} onClick={() => void account.save(track.id)}>
                Save
            </Button>
        </div>
    );
}
