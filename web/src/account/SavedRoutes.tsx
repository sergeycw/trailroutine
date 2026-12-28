import { BookmarkIcon, ChevronLeftIcon, EllipsisIcon, LoaderCircleIcon, RouteIcon, WifiOffIcon } from 'lucide-react';
import { type FormEvent, useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { LabelTooltip } from '@/components/ui/tooltip';
import { meters } from '@/elevation/format';
import { ShareRouteDialog } from '@/shared-route/ShareRouteDialog';
import { useAppStore } from '@/state/context';
import { formatLength } from '@/tracks/geometry';
import type { Track } from '@/tracks/model';
import { MAX_NAME_LENGTH, type SavedRoute } from './api';
import { useAccount, useAccountState } from './context';
import { decodeOutline } from './saved-route';
import { loadError } from './texts';

// The routes of the account in place of the track list (spec account-interface, «List of the saved routes»)

// the grid of the outline is 0…93 with a margin for the line width and the end marks
const VIEW_BOX = '-10 -10 113 113';

function Outline({ route, active }: { route: SavedRoute; active: boolean }) {
    const lines = useMemo(() => decodeOutline(route.outline), [route.outline]);
    const start = lines[0]?.[0];
    const end = lines.at(-1)?.at(-1);
    return (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            {start && end ? (
                <svg viewBox={VIEW_BOX} className={`size-8 ${active ? 'text-primary' : ''}`} aria-hidden="true">
                    {lines.map((line) => {
                        const points = line.map(({ x, y }) => `${x},${y}`).join(' ');
                        return (
                            <polyline
                                key={points}
                                points={points}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        );
                    })}
                    <circle cx={end.x} cy={end.y} r="8" className="fill-red-600" />
                    <circle cx={start.x} cy={start.y} r="8" className="fill-green-600" />
                </svg>
            ) : (
                <RouteIcon className="size-4" aria-hidden="true" />
            )}
        </span>
    );
}

interface RouteRowProps {
    route: SavedRoute;
    onRename: (route: SavedRoute) => void;
    onShare: (track: Track) => void;
}

function RouteRow({ route, onRename, onShare }: RouteRowProps) {
    const account = useAccount();
    const opening = useAccountState((state) => state.opening === route.id);
    const track = useAppStore((state) => state.tracks.find((item) => item.saved?.id === route.id));
    const selected = useAppStore((state) => track !== undefined && state.selected?.trackId === track.id);
    const numbers = [
        route.length !== null && formatLength(route.length),
        route.ascent !== null && `↑ ${meters(route.ascent)}`,
    ].filter(Boolean);
    const share = async () => {
        const loaded = await account.routeToShare(route);
        if (loaded) {
            onShare(loaded);
        }
    };
    return (
        <li
            className={`-mx-1 flex items-center gap-1 rounded-sm ${selected ? 'bg-muted' : ''}`}
            data-route={route.name}
            data-selected={selected || undefined}
        >
            <button
                type="button"
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm px-1 py-1 text-left hover:bg-muted"
                onClick={() => void account.openRoute(route)}
            >
                <Outline route={route} active={track !== undefined} />
                <span className="min-w-0 flex-1 text-sm leading-tight">
                    <span className="block truncate" title={route.name}>
                        {route.name}
                    </span>
                    <span className="text-muted-foreground text-xs tabular-nums">{numbers.join(' · ')}</span>
                </span>
                {opening && <LoaderCircleIcon className="size-4 shrink-0 animate-spin" aria-label="Loading" />}
            </button>
            <DropdownMenu>
                <DropdownMenuTrigger
                    render={<Button variant="ghost" size="icon-xs" aria-label={`Actions for ${route.name}`} />}
                >
                    <EllipsisIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-auto">
                    <DropdownMenuItem onClick={() => onRename(route)}>Rename</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void share()}>Share route…</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => account.deleteRoute(route)}>
                        Delete from account
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </li>
    );
}

function RenameRouteDialog({ route, onClose }: { route: SavedRoute; onClose: () => void }) {
    const account = useAccount();
    const [name, setName] = useState(route.name);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const errorId = useId();
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (busy || !name.trim()) {
            return;
        }
        setBusy(true);
        const code = await account.renameRoute(route, name);
        setBusy(false);
        if (code === null || code === 'NOT_SIGNED_IN' || code === 'ROUTE_NOT_FOUND') {
            onClose();
            return;
        }
        setError(code === 'OFFLINE' ? 'Not renamed, no connection' : 'Not renamed, try again later');
    };
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Rename</DialogTitle>
                </DialogHeader>
                <form className="contents" onSubmit={submit}>
                    <Input
                        aria-label="Name"
                        aria-describedby={errorId}
                        value={name}
                        maxLength={MAX_NAME_LENGTH}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <p id={errorId} role="alert" className="text-destructive text-sm empty:hidden">
                        {error}
                    </p>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={busy || !name.trim()}>
                            Save
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function AccountMenu({ email }: { email: string }) {
    const account = useAccount();
    return (
        <DropdownMenu>
            <LabelTooltip label="Account" side="bottom">
                <DropdownMenuTrigger
                    render={
                        <Button
                            size="icon-xs"
                            variant="ghost"
                            className="ml-auto rounded-full uppercase"
                            aria-label="Account"
                            data-testid="account-menu"
                        />
                    }
                >
                    {/* the circle stays small in the 44 px target of a finger */}
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 text-primary text-xs">
                        {Array.from(email)[0]}
                    </span>
                </DropdownMenuTrigger>
            </LabelTooltip>
            <DropdownMenuContent align="end" className="w-auto max-w-72">
                <p className="truncate px-1.5 py-1 text-muted-foreground text-xs" title={email}>
                    {email}
                </p>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void account.signOut()}>Sign out</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={account.openCloseDialog}>
                    Delete account
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function SavedRoutes() {
    const account = useAccount();
    const email = useAccountState((state) => state.email);
    const routes = useAccountState((state) => state.routes);
    const listError = useAccountState((state) => state.listError);
    const setPanel = useAppStore((state) => state.setTracksPanel);
    const [renaming, setRenaming] = useState<SavedRoute | null>(null);
    const [sharing, setSharing] = useState<Track | null>(null);
    return (
        <Card
            size="sm"
            className="pointer-events-auto w-full gap-1 rounded-lg py-1.5 animate-in fade-in-0 slide-in-from-top-2 animation-duration-150 motion-reduce:animate-none"
            data-testid="saved-routes"
        >
            <div className="flex items-center gap-1 px-1.5 pr-2.5">
                <LabelTooltip label="Back" side="bottom">
                    <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={() => setPanel('tracks')}>
                        <ChevronLeftIcon />
                    </Button>
                </LabelTooltip>
                <h2 className="min-w-0 truncate font-heading font-medium text-base">Saved in your account</h2>
                {email && <AccountMenu email={email} />}
            </div>
            <div className="border-border/60 border-t pt-1">
                {listError ? (
                    <div className="flex flex-col items-center gap-2 px-3 py-4 text-sm" role="alert">
                        <WifiOffIcon className="size-5 text-muted-foreground" aria-hidden="true" />
                        {loadError(listError)}
                        <Button size="sm" variant="outline" onClick={() => void account.reloadList()}>
                            Try again
                        </Button>
                    </div>
                ) : (
                    routes === null && (
                        <LoaderCircleIcon
                            className="mx-auto my-5 size-5 animate-spin text-muted-foreground"
                            aria-label="Loading"
                        />
                    )
                )}
                {!listError && routes?.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-3 py-4 text-muted-foreground text-sm">
                        <BookmarkIcon className="size-5" aria-hidden="true" />
                        Saved routes appear here
                    </div>
                )}
                {!listError && routes !== null && routes.length > 0 && (
                    <ul
                        className="max-h-[calc(100dvh-9rem-var(--bottom-inset))] overflow-y-auto px-2.5"
                        aria-label="Saved in your account"
                    >
                        {routes.map((route) => (
                            <RouteRow key={route.id} route={route} onRename={setRenaming} onShare={setSharing} />
                        ))}
                    </ul>
                )}
            </div>
            {renaming && <RenameRouteDialog route={renaming} onClose={() => setRenaming(null)} />}
            {sharing && <ShareRouteDialog track={sharing} onClose={() => setSharing(null)} />}
        </Card>
    );
}
