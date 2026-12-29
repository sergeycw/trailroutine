import { DownloadIcon, EllipsisIcon, MountainIcon, PencilIcon, Share2Icon, Trash2Icon, XIcon } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { SaveBookmark, SaveRow, useInAccount } from '@/account/SaveInCard';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useElevationProfile } from '@/elevation/context';
import type { TrackStats } from '@/elevation/controller';
import { meters } from '@/elevation/format';
import { useRoutePage } from '@/route-page/context';
import { useSheet } from '@/route-page/layout';
import { useRouteEditing } from '@/routing/editing-context';
import { routePending, routeStats } from '@/routing/line';
import { useAppStore } from '@/state/context';
import { useTrackActions } from './actions-context';
import { formatLength, tracksLength } from './geometry';
import { type Track, trackColor } from './model';
import { RenameTrackDialog } from './TrackDialogs';
import { DistanceMarksItem, TrackEditItems } from './TrackMenuItems';

// The card of the selected track under the top bar, on a phone at the bottom of the map (spec tracks, «Selected
// track» and «Track card»; design card-for-own-routes): the name, the numbers and every action of an own route while
// the map keeps its place. A click on a track line or on its name in the list, a loaded file, a route of the account
// and the end of an edit select a track. The page (RoutePage.tsx) is for a route that came by a link.

export const SAVED_TEXT = 'Only in this browser';
export const SAVED_HINT = 'Tracks stay in this browser. To take a track to another device, share a link or save a file';

// The ascent and the descent come from the elevation API, one request per set of lines (controller.stats). A leg
// that waits for the router is a straight placeholder: the request waits for the route. A track with the numbers of
// the router does not ask (skip).
function useTrackStats(track: Track, skip: boolean): TrackStats | null {
    const profile = useElevationProfile();
    const { segments } = track;
    const pending = track.routes?.some(routePending) ?? false;
    const [stats, setStats] = useState<{ segments: Track['segments']; value: TrackStats | null } | null>(null);
    useEffect(() => {
        if (pending || skip) {
            return;
        }
        let stale = false;
        void profile.stats(segments).then((value) => {
            if (!stale) {
                setStats({ segments, value });
            }
        });
        return () => {
            stale = true;
        };
    }, [profile, segments, pending, skip]);
    return stats?.segments === segments ? stats.value : null;
}

// on a phone, the buttons (44 px under a finger) stand in one line only without the icons next to the words
const NARROW = 'max-sm:[&_svg]:hidden max-sm:px-2.5';

// On a phone the card stands at the bottom of the window, above the bottom panels: the list and the search have the top,
// and the middle stays free for the line. The buttons of the map go above the card (--bottom-inset, App.tsx).
function useBottomCard(card: RefObject<HTMLElement | null>, enabled: boolean) {
    useEffect(() => {
        const element = card.current;
        if (!enabled || !element) {
            return;
        }
        const root = document.documentElement;
        const observer = new ResizeObserver(() => {
            root.style.setProperty('--sheet-inset', `calc(${element.offsetHeight}px + 0.75rem)`);
        });
        observer.observe(element);
        return () => {
            observer.disconnect();
            root.style.removeProperty('--sheet-inset');
        };
    }, [card, enabled]);
}

function Card({ track, segment }: { track: Track; segment: number | null }) {
    const actions = useTrackActions();
    const editing = useRouteEditing();
    const profile = useElevationProfile();
    const page = useRoutePage();
    const narrow = useSheet();
    const select = useAppStore((state) => state.selectTrack);
    const inBrowser = useAppStore((state) => state.tracksSaved);
    const inAccount = useInAccount(track);
    const profileOpen = useAppStore((state) => state.profile?.trackId === track.id && state.profile.segment === null);
    // the numbers of the router come with the route and have the travel time; a track from a file, or with a straight
    // leg, has the ascent and the descent of the elevation API (design live-route-stats)
    const routed = routeStats(track.segments, track.routes);
    // one ascent on the screen: with the open profile of the track, the card shows the numbers of the profile (the
    // same request)
    const sampled = useTrackStats(track, routed !== null && !profileOpen);
    const stats = (profileOpen ? sampled : null) ?? routed ?? sampled;
    const [renaming, setRenaming] = useState(false);
    const hasLines = track.segments.some((points) => points.length > 1);
    const pending = track.routes?.some(routePending) ?? false;
    const card = useRef<HTMLDivElement>(null);
    useBottomCard(card, narrow);
    // the text and the photos of the author of the link, which the card does not show
    const hasPage = track.fromLink && (track.description || track.photos?.length);
    return (
        <div
            ref={card}
            className="glass pointer-events-auto flex w-full flex-col gap-2 rounded-lg px-4 pt-3.5 pb-3 animate-in fade-in-0 slide-in-from-top-2 animation-duration-150 motion-reduce:animate-none max-sm:fixed max-sm:inset-x-3 max-sm:bottom-[calc(var(--bottom-inset)-var(--sheet-inset,0px)+0.75rem)] max-sm:w-auto"
            data-testid="track-card"
            data-track={track.name}
        >
            <div className="flex items-center gap-2">
                {/* the color only marks the track: the palette is in the list row and in the editor row */}
                <span
                    className="h-1.5 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: trackColor(track.color) }}
                    aria-hidden="true"
                />
                <h2 className="min-w-0 flex-1 truncate font-heading font-medium text-base leading-6" title={track.name}>
                    {track.name}
                </h2>
                <SaveBookmark track={track} />
                <LabelTooltip label="Close" side="bottom">
                    <Button
                        variant="ghost"
                        size="icon-xs"
                        // the target of 44 px goes over the card margins: the row keeps its height
                        className="touch:-my-2.5 touch:-mr-3"
                        aria-label="Close"
                        onClick={() => select(null)}
                    >
                        <XIcon />
                    </Button>
                </LabelTooltip>
            </div>
            <p className="text-muted-foreground text-xs tabular-nums" data-testid="track-card-stats">
                {pending && <span aria-hidden="true">≈ </span>}
                {hasLines && formatLength(tracksLength(track.segments))}
                {stats && ` · ↑ ${meters(stats.ascent)} · ↓ ${meters(stats.descent)}`}
                {/* a track with only waypoints has no other number */}
                {!hasLines &&
                    track.points.length > 0 &&
                    `${track.points.length} ${track.points.length === 1 ? 'point' : 'points'}`}
            </p>
            <div className="flex flex-wrap items-center gap-1 max-sm:gap-0">
                <Button size="sm" className={NARROW} onClick={() => editing.edit(track.id, segment)}>
                    <PencilIcon />
                    Edit
                </Button>
                {hasLines && (
                    <Button
                        size="sm"
                        variant="ghost"
                        className={NARROW}
                        aria-pressed={profileOpen}
                        onClick={() => (profileOpen ? profile.close() : profile.open(track.id))}
                    >
                        <MountainIcon />
                        Profile
                    </Button>
                )}
                <Button size="sm" variant="ghost" className={NARROW} onClick={() => void actions.saveGpx(track)}>
                    <DownloadIcon />
                    GPX
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    className={NARROW}
                    // a leg without the answer of the router is not in a link
                    disabled={pending}
                    onClick={() => void page.openShare(track)}
                >
                    <Share2Icon />
                    Share
                </Button>
                <DropdownMenu>
                    <LabelTooltip label="More actions" side="bottom">
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="More" />}>
                            <EllipsisIcon />
                        </DropdownMenuTrigger>
                    </LabelTooltip>
                    <DropdownMenuContent align="start" className="w-auto">
                        {hasPage && (
                            <>
                                <DropdownMenuItem onClick={() => page.open(track.id)}>Route page</DropdownMenuItem>
                                <DropdownMenuSeparator />
                            </>
                        )}
                        <TrackEditItems track={track} onRename={() => setRenaming(true)} />
                        <DistanceMarksItem track={track} />
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => actions.saveKml(track)}>Save as KML</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                {/* the removal has «Undo» in its notice (design undo-track-delete), so a button is safe here */}
                <LabelTooltip label="Delete" side="bottom">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="ml-auto text-destructive hover:text-destructive"
                        aria-label="Delete"
                        onClick={() => actions.remove(track)}
                    >
                        <Trash2Icon />
                    </Button>
                </LabelTooltip>
            </div>
            <SaveRow track={track} />
            {inBrowser && !inAccount && (
                <p className="text-muted-foreground text-xs" title={SAVED_HINT}>
                    {SAVED_TEXT}
                </p>
            )}
            {renaming && <RenameTrackDialog track={track} onClose={() => setRenaming(false)} />}
        </div>
    );
}

export function TrackCard() {
    const selected = useAppStore((state) => state.selected);
    const track = useAppStore((state) => state.tracks.find((item) => item.id === state.selected?.trackId));
    // a new card for a new track: the open rename dialog and the numbers belong to one track
    return track && selected ? <Card key={track.id} track={track} segment={selected.segment} /> : null;
}
