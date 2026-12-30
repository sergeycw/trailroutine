import {
    BookmarkIcon,
    EllipsisIcon,
    EllipsisVerticalIcon,
    EyeIcon,
    EyeOffIcon,
    FolderOpenIcon,
    ListIcon,
    LoaderCircleIcon,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { AccountEntry } from '@/account/AccountEntry';
import { useAccountState } from '@/account/context';
import { useInAccount } from '@/account/SaveInCard';
import { PRESSED, ROUND_BUTTON } from '@/components/round-button';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LabelTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { tracksRouting } from '@/routing/line';
import { RouteThread } from '@/routing/RouteThread';
import { RoutingButton } from '@/routing/RoutingButton';
import { useAppStore } from '@/state/context';
import { useTrackActions } from './actions-context';
import { CloseListButton } from './CloseListButton';
import { ColorPicker } from './ColorPicker';
import { formatLength, tracksLength } from './geometry';
import { keptTracks, type Track } from './model';
import { RenameTrackDialog } from './TrackDialogs';
import { TrackMenuItems } from './TrackMenuItems';

// Track list (design add-web-tracks, «Список треков»; layout: mock-up 4a, design polish-web-ui): a header with the
// list menu, track rows with the track menu; a track link goes into the search box (design search-track-links). The
// menu texts are from the old client. Actions: createTrackActions (actions.ts).

function TrackRow({ track, onRename }: { track: Track; onRename: (track: Track) => void }) {
    const actions = useTrackActions();
    const edited = useAppStore((state) => state.routeEdit?.trackId === track.id);
    const selected = useAppStore((state) => state.selected?.trackId === track.id);
    const inAccount = useInAccount(track);
    return (
        // the track in editing and the selected track are highlighted (the edit class of a row in the old client)
        <li
            className={`-mx-1 flex min-h-6 touch:min-h-11 items-center gap-1 rounded-sm px-1 ${edited || selected ? 'bg-muted' : ''}`}
            data-track={track.name}
            data-editing={edited || undefined}
            data-selected={selected || undefined}
        >
            <Checkbox
                aria-label={`Show ${track.name}`}
                checked={track.visible}
                onCheckedChange={(checked, details) =>
                    actions.setVisible(track, checked, (details.event as MouseEvent | undefined)?.shiftKey === true)
                }
            />
            <ColorPicker track={track} />
            <button
                type="button"
                className="min-w-0 flex-1 self-stretch truncate text-left hover:underline"
                title={track.name}
                onClick={() => actions.showTrack(track)}
            >
                {track.name}
            </button>
            {inAccount && (
                <BookmarkIcon
                    className="size-3 shrink-0 fill-primary text-primary"
                    aria-label="Saved in your account"
                />
            )}
            <span className="shrink-0 text-muted-foreground text-xs tabular-nums" data-testid="track-length">
                {formatLength(tracksLength(track.segments))}
            </span>
            <DropdownMenu>
                <DropdownMenuTrigger
                    render={<Button variant="ghost" size="icon-xs" aria-label={`Actions for ${track.name}`} />}
                >
                    <EllipsisVerticalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-auto">
                    <TrackMenuItems track={track} onRename={onRename} />
                </DropdownMenuContent>
            </DropdownMenu>
        </li>
    );
}

// Round list button at the top left (design layout-three-zones), the list is a drop-down panel under the row (TopBar).
// The track count is data, not a label, so it is a badge in the button corner; tests find the button by the aria-label
// with the count
export function TracksButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
    const count = useAppStore((state) => keptTracks(state.tracks).length);
    const loading = useAppStore((state) => state.loadingTracks > 0);
    // waiting for routing after Finish editing: the editor row with the routing button is gone (spec route-editing,
    // «Ожидание прокладки в верхней строке»); the label stays «Tracks N», the wait shows in the tooltip, aria-description and aria-busy
    const routing = useAppStore((state) => tracksRouting(state.tracks));
    const label = count > 0 ? `Tracks ${count}` : 'Tracks';
    return (
        <LabelTooltip label={routing ? `${label}. Calculating route` : label} side="bottom">
            <Button
                variant="ghost"
                size="icon-lg"
                className={cn(ROUND_BUTTON, 'relative', open && PRESSED)}
                aria-label={label}
                aria-description={routing ? 'Calculating route' : undefined}
                aria-expanded={open}
                aria-busy={loading || routing || undefined}
                onClick={onToggle}
            >
                {/* loading by link is not routing: its own spinner; the thread shows only the wait for a route (design
                route-thread-loader) */}
                {loading ? (
                    <LoaderCircleIcon className="animate-spin" aria-label="Loading tracks" />
                ) : routing ? (
                    <RouteThread variant="icon" />
                ) : (
                    <ListIcon />
                )}
                {count > 0 && (
                    <span
                        className={cn(
                            '-top-1 -right-1 absolute flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-medium text-[10px] tabular-nums leading-none',
                            // on the pressed button the badge changes its colors, else the two fills merge
                            open ? 'bg-white text-primary ring-1 ring-primary' : 'bg-primary text-primary-foreground',
                        )}
                    >
                        {count}
                    </span>
                )}
            </Button>
        </LabelTooltip>
    );
}

// List panel: a header with the list tools (routing, file, list menu) and track rows. «New track» is a button of the
// top row
export function TrackList() {
    const actions = useTrackActions();
    const allTracks = useAppStore((state) => state.tracks);
    const tracks = useMemo(() => keptTracks(allTracks), [allTracks]);
    const inBrowser = useAppStore((state) => state.tracksSaved);
    // with an account, the bookmarks of the rows show which tracks are saved
    const signedOut = useAccountState((state) => state.status === 'out');
    const [renaming, setRenaming] = useState<Track | null>(null);
    // follows the checkboxes, not the last press of the eye button: one checkbox can change at any time
    const anyVisible = tracks.some((track) => track.visible);
    const visibilityLabel = anyVisible ? 'Hide all tracks' : 'Show all tracks';
    const fileInput = useRef<HTMLInputElement>(null);

    return (
        <Card
            size="sm"
            className="pointer-events-auto w-full gap-1 rounded-lg py-1.5 animate-in fade-in-0 slide-in-from-top-2 animation-duration-150 motion-reduce:animate-none"
            data-testid="track-list"
        >
            <div className="flex items-center gap-1 max-sm:gap-0 px-1.5">
                <RoutingButton />
                <LabelTooltip label="Open file" side="bottom">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Open file"
                        onClick={() => fileInput.current?.click()}
                    >
                        <FolderOpenIcon />
                    </Button>
                </LabelTooltip>
                <input
                    ref={fileInput}
                    type="file"
                    multiple
                    hidden
                    data-testid="track-file-input"
                    onChange={(event) => {
                        actions.openFiles([...(event.target.files ?? [])]);
                        event.target.value = '';
                    }}
                />
                {tracks.length > 0 && (
                    <LabelTooltip label={visibilityLabel} side="bottom">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            // phones narrower than 390 px have no room for it next to «Saved 128»: there it is in the menu
                            className="max-[24.375rem]:hidden"
                            aria-label={visibilityLabel}
                            onClick={() => actions.setAllVisible(!anyVisible)}
                        >
                            {anyVisible ? <EyeIcon /> : <EyeOffIcon />}
                        </Button>
                    </LabelTooltip>
                )}
                <div className="ml-auto">
                    <AccountEntry />
                </div>
                <DropdownMenu>
                    <LabelTooltip label="Menu" side="bottom">
                        <DropdownMenuTrigger
                            render={<Button variant="ghost" size="icon-sm" aria-label="Tracks menu" />}
                        >
                            <EllipsisIcon />
                        </DropdownMenuTrigger>
                    </LabelTooltip>
                    <DropdownMenuContent align="end" className="w-auto">
                        {tracks.length > 0 && (
                            <DropdownMenuItem
                                className="min-[24.375rem]:hidden"
                                onClick={() => actions.setAllVisible(!anyVisible)}
                            >
                                {visibilityLabel}
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={actions.copyAllLink}>Copy link for all tracks</DropdownMenuItem>
                        <DropdownMenuItem onClick={actions.copyVisibleLink}>
                            Copy link for visible tracks
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={actions.newTrackFromVisible}>
                            Create new track from all visible tracks
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={actions.removeHidden}>
                            Delete hidden tracks
                        </DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onClick={actions.removeAll}>
                            Delete all tracks
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                <CloseListButton />
            </div>
            {tracks.length > 0 && (
                <h2 className="border-border/60 border-t px-2.5 pt-1.5 font-medium text-muted-foreground text-xs">
                    On the map
                </h2>
            )}
            {tracks.length > 0 ? (
                <ul
                    className="max-h-[calc(100dvh-14rem-var(--bottom-inset))] overflow-y-auto px-2.5"
                    aria-label="Tracks"
                >
                    {tracks.map((track) => (
                        <TrackRow key={track.id} track={track} onRename={setRenaming} />
                    ))}
                </ul>
            ) : (
                <p className="border-border/60 border-t px-3 pt-2 pb-1 text-muted-foreground text-xs">
                    No tracks yet: open or drop a file, paste a link into search or draw a new one
                </p>
            )}
            {/* nothing else says where the tracks live: they do not go to another browser or device by themselves
                (design selected-track-card) */}
            {inBrowser && signedOut && (
                <p
                    className="px-3 pt-0.5 pb-0.5 text-muted-foreground text-xs"
                    title="Tracks stay in this browser. To take a track to another device, share a link or save a file"
                    data-testid="tracks-saved"
                >
                    Only in this browser
                </p>
            )}
            {renaming && <RenameTrackDialog track={renaming} onClose={() => setRenaming(null)} />}
        </Card>
    );
}
