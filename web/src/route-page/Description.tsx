import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAppStoreApi } from '@/state/context';
import { DESCRIPTION_LIMIT, type Track } from '@/tracks/model';

// The description of the route, written on the page (spec route-page, «Description on the page»). An empty text is no
// description.
export function Description({ track, editable }: { track: Track; editable: boolean }) {
    const store = useAppStoreApi();
    const [text, setText] = useState<string | null>(null);
    const draft = useRef<string | null>(null);
    draft.current = text;
    const opener = useRef<HTMLButtonElement>(null);
    const closed = useRef(false);

    const save = (value: string) => {
        const current = store.getState().tracks.find((item) => item.id === track.id);
        const description = value.trim() || undefined;
        if (current && current.description !== description) {
            store.getState().updateTrack(track.id, { description });
        }
    };
    const close = () => {
        closed.current = true;
        setText(null);
    };
    // the button comes back in the place of the field, and the keyboard goes on from it
    useEffect(() => {
        if (text === null && closed.current) {
            closed.current = false;
            opener.current?.focus();
        }
    }, [text]);
    // the user left the page with an open field: the text is work of the user, keep it
    // biome-ignore lint/correctness/useExhaustiveDependencies: only when the page goes away, save reads the store
    useEffect(
        () => () => {
            if (draft.current !== null) {
                save(draft.current);
            }
        },
        [],
    );

    if (text !== null) {
        const onKeyDown = (event: KeyboardEvent) => {
            // Escape on the page goes back to the map (RoutePage.tsx), here it only closes the field
            if (event.key === 'Escape') {
                event.stopPropagation();
                close();
            }
        };
        return (
            <form
                className="-mx-2 flex shrink-0 flex-col gap-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    save(text);
                    close();
                }}
            >
                <textarea
                    // biome-ignore lint/a11y/noAutofocus: the field opens on a press of the user
                    autoFocus
                    aria-label="Description"
                    className="field-sizing-content max-h-80 min-h-24 w-full resize-none rounded-sm border border-primary bg-transparent px-2 py-2 text-base leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/20 md:text-sm touch:text-base"
                    maxLength={DESCRIPTION_LIMIT}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={onKeyDown}
                />
                <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={close}>
                        Cancel
                    </Button>
                    <Button type="submit" size="sm">
                        Save
                    </Button>
                </div>
            </form>
        );
    }
    if (!editable) {
        return track.description ? (
            <p className="shrink-0 whitespace-pre-wrap break-words text-sm leading-relaxed">{track.description}</p>
        ) : null;
    }
    if (!track.description) {
        return (
            <button
                ref={opener}
                type="button"
                className="-mx-2 min-h-9 shrink-0 rounded-sm border border-dashed px-2 text-left text-muted-foreground text-sm hover:bg-accent touch:min-h-11"
                onClick={() => setText('')}
            >
                Add a description
            </button>
        );
    }
    return (
        <button
            ref={opener}
            type="button"
            title="Edit the description"
            className="-mx-2 shrink-0 cursor-text select-text whitespace-pre-wrap break-words rounded-sm px-2 py-1 text-left text-sm leading-relaxed hover:bg-accent"
            onClick={() => setText(track.description ?? '')}
        >
            {track.description}
        </button>
    );
}
