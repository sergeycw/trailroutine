import { CheckIcon, LoaderCircleIcon, Redo2Icon, Share2Icon, Undo2Icon, XIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { LabelTooltip } from '@/components/ui/tooltip';
import { meters } from '@/elevation/format';
import { useProfileAscent } from '@/elevation/profile-ascent';
import { cn } from '@/lib/utils';
import { ShareRouteDialog } from '@/shared-route/ShareRouteDialog';
import { useAppStore } from '@/state/context';
import { useTrackActions } from '@/tracks/actions-context';
import { ColorPicker } from '@/tracks/ColorPicker';
import { formatLength, tracksLength } from '@/tracks/geometry';
import { TrackExportItems } from '@/tracks/TrackExportItems';
import { useRouteEditing } from './editing-context';
import { formatDuration } from './format';
import { routePending, routeStats } from './line';
import { RoutingButton } from './RoutingButton';
import { TrackNameInput } from './TrackNameInput';

// The line editor in the top row instead of the search (mock-up 4a, design polish-web-ui; before: a bar at the bottom
// center, decision of the owner 2026-10-09): color palette, name field and track length, routing activity, Undo, Redo,
// «Share track», the check mark «Finish editing» (name, color and export without an exit from editing: design
// editor-name-share and editor-row-cleanup). A phone needs the check mark: it has no Escape. Below 640 px the row is two
// lines (design phone-pass): the name with the numbers and the check mark, and under them the tools; in one line the
// name and the numbers were cut. The hint for the Join and Shortcut choice is not here but at the point on the map, as
// in the mock-up (ToolHintOnMap, design editor-hint-at-point).
export function EditPanel() {
    const editing = useRouteEditing();
    const edit = useAppStore((state) => state.routeEdit);
    const track = useAppStore((state) => state.tracks.find((item) => item.id === state.routeEdit?.trackId));
    const tool = useAppStore((state) => state.lineTool);
    const loading = useAppStore((state) => state.loadingTracks > 0);
    const activity = useAppStore((state) => state.routingActivity);
    const engineStatus = useSyncExternalStore(editing.subscribeEngine, editing.engineStatus);
    const actions = useTrackActions();
    const profileAscent = useProfileAscent(track?.id ?? null);
    const [sharing, setSharing] = useState(false);
    if (!edit || !track) {
        return null;
    }
    // a leg waits for the router: its part of the length is a straight line (change pending-leg-feedback)
    const approximate = track.routes?.some(routePending) ?? false;
    const stats = routeStats(track.segments, track.routes);
    // one ascent on the screen: with a calculated profile of the track, the row shows the ascent of the profile
    const ascent = profileAscent ?? stats?.ascent;
    // the cold start of the engine in the browser takes 10 to 20 s: without the text, the first route looks hung
    const engineLoading = activity !== null && engineStatus === 'loading';
    // A new track that the user does not want (feedback of a tester, 2026-12-15): the track goes away with the notice
    // «Track deleted · Undo». stop() first: it removes a line of fewer than two points without a notice
    const discard = () => {
        editing.stop();
        actions.remove(track);
    };
    return (
        // data-drawing is the drawing mode for tests: before, tests detected it by the hint text
        <div
            className="w-full animate-in fade-in-0 animation-duration-150 motion-reduce:animate-none"
            data-testid="edit-panel"
            data-drawing={edit.drawing || undefined}
        >
            <div
                data-top-row
                className="glass pointer-events-auto flex min-h-13 w-full items-center gap-1 rounded-xl px-2 max-sm:flex-wrap max-sm:gap-y-0 max-sm:py-1"
            >
                <ColorPicker track={track} />
                {/* the name above its numbers, as in the track card: in one line with the ascent and the time the
                    name had no room (design live-route-stats) */}
                <div className="flex min-w-0 flex-1 flex-col">
                    <TrackNameInput key={track.id} track={track} />
                    {/* the track length while you draw: the track list button is not in the top row at that time.
                        While a leg waits for the router, the length is dimmed and has the sign ≈ */}
                    <span
                        className={cn(
                            'truncate px-1 text-muted-foreground text-xs tabular-nums',
                            approximate && 'opacity-60',
                        )}
                        title={approximate ? 'Straight-line length until the route is ready' : undefined}
                        data-approximate={approximate || undefined}
                    >
                        {approximate && <span aria-hidden="true">≈ </span>}
                        <span data-testid="edit-length">{formatLength(tracksLength(track.segments))}</span>
                        {/* the ascent and the time of the router, when each leg is routed */}
                        {stats && ascent !== undefined && (
                            <span data-testid="edit-stats">
                                {` · ↑ ${meters(ascent)} · ${formatDuration(stats.time)}`}
                            </span>
                        )}
                    </span>
                </div>
                {/* the tools are one group: on a narrow screen it is the second line, and a long activity name is cut before
                    a button goes to a third line */}
                <div className="flex min-w-0 items-center gap-1 max-sm:order-1 max-sm:basis-full max-sm:gap-0">
                    <RoutingButton labeled />
                    <LabelTooltip label="Undo (Cmd/Ctrl+Z)" side="bottom">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="max-sm:ml-auto"
                            aria-label="Undo"
                            // the Join and Shortcut choice on the map (design add-web-line-tools): a line edit would shift the
                            // index of the point that the choice starts from
                            disabled={!edit.canUndo || tool !== null}
                            onClick={editing.undo}
                        >
                            <Undo2Icon />
                        </Button>
                    </LabelTooltip>
                    <LabelTooltip label="Redo (Cmd/Ctrl+Shift+Z)" side="bottom">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Redo"
                            disabled={!edit.canRedo || tool !== null}
                            onClick={editing.redo}
                        >
                            <Redo2Icon />
                        </Button>
                    </LabelTooltip>
                    <DropdownMenu>
                        <LabelTooltip label="Share track" side="bottom">
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label="Share track"
                                        aria-busy={loading || undefined}
                                    />
                                }
                            >
                                {/* «Save as GPX» waits for the elevation API, and in the editor there is no Tracks button
                            with a spinner (design trim-track-menus) */}
                                {loading ? <LoaderCircleIcon className="animate-spin" /> : <Share2Icon />}
                            </DropdownMenuTrigger>
                        </LabelTooltip>
                        <DropdownMenuContent align="end" className="w-auto">
                            <TrackExportItems track={track} onShare={() => setSharing(true)} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                    {edit.isNew && !tool && (
                        <LabelTooltip label="Discard track" side="bottom">
                            <Button variant="ghost" size="icon-sm" aria-label="Discard track" onClick={discard}>
                                <XIcon />
                            </Button>
                        </LabelTooltip>
                    )}
                </div>
                {/* Done has a --primary fill, not the glass of the round map buttons: glass on a glass row is hard to see */}
                {tool ? (
                    <Button size="sm" variant="outline" aria-label="Cancel" onClick={editing.cancelTool}>
                        <XIcon />
                        <span className="max-sm:hidden">Cancel</span>
                    </Button>
                ) : (
                    <LabelTooltip label="Finish editing (Esc)" side="bottom">
                        <Button
                            size="sm"
                            className="max-sm:w-9 max-sm:px-0 touch:max-sm:w-11"
                            // the visible word is the start of the name; on a phone only the check mark fits
                            aria-label="Done, finish editing"
                            onClick={editing.stop}
                        >
                            <CheckIcon />
                            <span className="max-sm:hidden">Done</span>
                        </Button>
                    </LabelTooltip>
                )}
            </div>
            {sharing && <ShareRouteDialog track={track} onClose={() => setSharing(false)} />}
            {engineLoading && (
                <div
                    role="status"
                    className="glass pointer-events-auto mt-2 w-fit max-w-full rounded-lg px-2.5 py-1 text-xs"
                    data-testid="engine-loading-hint"
                >
                    Loading routing… The first route takes a few seconds
                </div>
            )}
        </div>
    );
}
