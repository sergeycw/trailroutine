import { CheckIcon, Redo2Icon, RulerIcon, Undo2Icon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useAppStore } from '@/state/context';
import { formatLength, tracksLength } from '@/tracks/geometry';
import { useRouteEditing } from './editing-context';

// The row of the ruler in place of the search (design modes-and-ruler): the length, Undo and Redo, the cross that drops
// the measurement and the blue «Save», which makes a track of it. The blue button saves, as «Done» of the editor does: a
// blue check mark that dropped the line lost measurements of users (design ruler-save-button). No color, name, routing and «Share» of the editor row (EditPanel): the line
// is temporary and its legs are straight. Below 640 px it is two lines, as the editor row (design phone-pass).
export function RulerPanel() {
    const editing = useRouteEditing();
    const edit = useAppStore((state) => state.routeEdit);
    const track = useAppStore((state) => state.tracks.find((item) => item.id === state.routeEdit?.trackId));
    if (!edit || !track) {
        return null;
    }
    return (
        <div
            className="glass pointer-events-auto flex min-h-13 w-full items-center gap-1 rounded-xl px-2 max-sm:flex-wrap max-sm:gap-y-0 max-sm:py-1 animate-in fade-in-0 animation-duration-150 motion-reduce:animate-none"
            data-top-row
            data-testid="ruler-panel"
            data-drawing={edit.drawing || undefined}
        >
            <RulerIcon aria-hidden="true" className="mx-1 size-4 shrink-0 text-muted-foreground" />
            <div className="flex min-w-0 flex-1 flex-col px-1">
                <span className="whitespace-nowrap font-medium text-sm tabular-nums" data-testid="ruler-length">
                    {formatLength(tracksLength(track.segments))}
                </span>
                <span className="truncate text-muted-foreground text-xs">Straight-line distance</span>
            </div>
            <div className="flex items-center gap-1 max-sm:order-1 max-sm:basis-full max-sm:gap-0">
                <LabelTooltip label="Undo (Cmd/Ctrl+Z)" side="bottom">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Undo"
                        disabled={!edit.canUndo}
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
                        disabled={!edit.canRedo}
                        onClick={editing.redo}
                    >
                        <Redo2Icon />
                    </Button>
                </LabelTooltip>
            </div>
            <LabelTooltip label="Close ruler (Esc)" side="bottom">
                <Button variant="ghost" size="icon-sm" aria-label="Close ruler" onClick={editing.stop}>
                    <XIcon />
                </Button>
            </LabelTooltip>
            <LabelTooltip label="Save as track" side="bottom">
                <Button
                    size="sm"
                    className="max-sm:w-9 max-sm:px-0 touch:max-sm:w-11"
                    aria-label="Save as track"
                    disabled={edit.line.waypoints.length < 2}
                    onClick={editing.keepMeasurement}
                >
                    <CheckIcon />
                    <span className="max-sm:hidden">Save</span>
                </Button>
            </LabelTooltip>
        </div>
    );
}
