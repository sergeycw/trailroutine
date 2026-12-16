import { useMap } from '@vis.gl/react-maplibre';
import { CheckIcon } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAtPoint } from '@/map/at-point';
import { useAppStore, useAppStoreApi } from '@/state/context';
import type { PointDialog } from '@/state/store';
import { useTrackActions } from './actions-context';

// The name of a track point: a small field at the point (design map-context-menu), after the point is added and by
// Rename in the point menu. Not a modal: while the user adds points, the click that puts the next point also saves
// the name of this one.

// what hikers mark most often; a click saves the name at once
const PRESETS = ['Water', 'Camp', 'Pass', 'Hut'];

// a new key for each opening: the form of the next point starts with its own name
let opened = 0;
const keys = new WeakMap<PointDialog, number>();
function keyOf(dialog: PointDialog): number {
    const key = keys.get(dialog) ?? ++opened;
    keys.set(dialog, key);
    return key;
}

export function PointNameOnMap() {
    const dialog = useAppStore((state) => state.pointDialog);
    // the point or its track is gone (a removal, an undo): there is nothing to name
    const exists = useAppStore((state) =>
        state.tracks.some((track) => track.id === dialog?.trackId && track.points.includes(dialog.point)),
    );
    return dialog && exists ? <PointNameForm key={keyOf(dialog)} dialog={dialog} /> : null;
}

function PointNameForm({ dialog }: { dialog: PointDialog }) {
    const { current } = useMap();
    const map = current?.getMap();
    const store = useAppStoreApi();
    const actions = useTrackActions();
    const [name, setName] = useState(dialog.point.name);
    const form = useRef<HTMLFormElement>(null);
    const probe = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    useAtPoint(map, dialog.point, form, probe);

    function close() {
        // the focus goes back to the map: the editor keys continue to work. A click outside already moved it
        if (form.current?.contains(document.activeElement)) {
            map?.getCanvas().focus({ preventScroll: true });
        }
        store.getState().setPointDialog(null);
    }
    function save(value: string) {
        if (value !== dialog.point.name) {
            actions.renamePoint(dialog.trackId, dialog.point, value);
        }
        close();
    }
    // the document listeners below live as long as the form and read the typed name at the time of the click
    const saveTyped = useRef(() => {});
    saveTyped.current = () => save(name);

    useEffect(() => {
        input.current?.focus({ preventScroll: true });
        input.current?.select();
    }, []);

    // A click outside saves the name, in the capture phase: before the map puts the next point. Without the point mode
    // the map does not get this click, else it would end the edit of the line or clear the selection. A map pan sends
    // no click: the field stays open and follows the point.
    useEffect(() => {
        const onOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            if (form.current?.contains(target)) {
                return;
            }
            const adding = store.getState().pointTool !== null;
            saveTyped.current();
            if (event.type === 'click' && !adding && map?.getContainer().contains(target)) {
                event.stopPropagation();
            }
        };
        document.addEventListener('click', onOutside, true);
        document.addEventListener('contextmenu', onOutside, true);
        return () => {
            document.removeEventListener('click', onOutside, true);
            document.removeEventListener('contextmenu', onOutside, true);
        };
    }, [store, map]);

    function onKeyDown(event: KeyboardEvent) {
        // Escape that cancels an IME composition does not close the field (as in TrackNameInput)
        if (event.key !== 'Escape' || event.nativeEvent.isComposing || event.keyCode === 229) {
            return;
        }
        // the same Escape must not end the point mode or the edit: the editor listens on document
        event.nativeEvent.stopImmediatePropagation();
        event.preventDefault();
        close();
    }

    // in body, above the panels: inside the map, the track card would cover the field
    return createPortal(
        <>
            <div ref={probe} className="pointer-events-none invisible fixed bottom-0 h-(--bottom-inset)" />
            <form
                ref={form}
                role="dialog"
                aria-label="Point name"
                className="glass fixed top-0 left-0 z-40 flex w-60 flex-col gap-1.5 rounded-xl p-1.5"
                data-testid="point-name"
                onKeyDown={onKeyDown}
                onSubmit={(event) => {
                    event.preventDefault();
                    save(name);
                }}
            >
                <div className="flex items-center gap-1.5">
                    <Input
                        ref={input}
                        aria-label="Point name"
                        className="h-8 min-w-0 flex-1"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <Button type="submit" size="icon" aria-label="Save">
                        <CheckIcon />
                    </Button>
                </div>
                <div className="flex gap-1">
                    {PRESETS.map((preset) => (
                        <Button
                            key={preset}
                            type="button"
                            variant="outline"
                            size="xs"
                            className="flex-1"
                            onClick={() => save(preset)}
                        >
                            {preset}
                        </Button>
                    ))}
                </div>
            </form>
        </>,
        document.body,
    );
}
