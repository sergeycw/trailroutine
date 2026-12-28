import { EllipsisIcon, MountainIcon, PencilIcon, Share2Icon, Trash2Icon, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SaveBookmark, SaveRow, useInAccount } from '@/account/SaveInCard';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useElevationProfile } from '@/elevation/context';
import type { TrackStats } from '@/elevation/controller';
import { meters } from '@/elevation/format';
import { getActivity } from '@/routing/brouter';
import { useRouteEditing } from '@/routing/editing-context';
import { formatDuration } from '@/routing/format';
import { routeActivity, routePending, routeStats } from '@/routing/line';
import { ShareRouteDialog } from '@/shared-route/ShareRouteDialog';
import { useAppStore } from '@/state/context';
import { useTrackActions } from './actions-context';
import { formatLength, tracksLength } from './geometry';
import { type Track, trackColor } from './model';
import { RenameTrackDialog } from './TrackDialogs';
import { TrackExportItems } from './TrackExportItems';
import { TrackMenuItems } from './TrackMenuItems';

// The card of the selected track under the top bar (spec tracks, «Selected track» and «Track card»; design
// selected-track-card): the name, the length with the ascent and the descent, «Edit», «Profile», «Share», the other
// track actions and «Delete». A click on a track line, on its name in the list, a loaded link or file and the end of
// an edit select a track; before, a track at rest had no numbers and no actions outside the list menu, and a click on
// its line started an edit.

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

// on a phone, the five buttons of 44 px stand in one line only without the icons next to the words
const NARROW = 'touch:max-sm:[&_svg]:hidden';

function Card({ track, segment }: { track: Track; segment: number | null }) {
    const actions = useTrackActions();
    const editing = useRouteEditing();
    const profile = useElevationProfile();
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
    const activity = routed ? getActivity(routeActivity(track.routes)) : null;
    const [renaming, setRenaming] = useState(false);
    const [sharing, setSharing] = useState(false);
    const hasLines = track.segments.some((points) => points.length > 1);
    const pending = track.routes?.some(routePending) ?? false;
    return (
        <div
            className="glass pointer-events-auto flex w-full flex-col gap-2 rounded-lg px-4 pt-3.5 pb-3 animate-in fade-in-0 slide-in-from-top-2 animation-duration-150 motion-reduce:animate-none"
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
                {routed && ` · ${formatDuration(routed.time)}`}
                {activity && ` · ${activity.title}`}
                {track.points.length > 0 &&
                    `${hasLines ? ' · ' : ''}${track.points.length} ${track.points.length === 1 ? 'point' : 'points'}`}
            </p>
            <div className="flex flex-wrap items-center gap-1 touch:max-sm:gap-0">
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
                <DropdownMenu>
                    <DropdownMenuTrigger render={<Button size="sm" variant="ghost" className={NARROW} />}>
                        <Share2Icon />
                        Share
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-auto">
                        <DropdownMenuItem onClick={() => setSharing(true)}>Share route…</DropdownMenuItem>
                        <TrackExportItems track={track} />
                    </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                    <LabelTooltip label="More actions" side="bottom">
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="More" />}>
                            <EllipsisIcon />
                        </DropdownMenuTrigger>
                    </LabelTooltip>
                    <DropdownMenuContent align="start" className="w-auto">
                        <TrackMenuItems track={track} card onRename={() => setRenaming(true)} />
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
            {sharing && <ShareRouteDialog track={track} onClose={() => setSharing(false)} />}
        </div>
    );
}

export function TrackCard() {
    const selected = useAppStore((state) => state.selected);
    const track = useAppStore((state) => state.tracks.find((item) => item.id === state.selected?.trackId));
    // a new card for a new track: the open rename dialog and the numbers belong to one track
    return track && selected ? <Card key={track.id} track={track} segment={selected.segment} /> : null;
}
