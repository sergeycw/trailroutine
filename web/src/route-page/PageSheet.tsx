import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { HALF_SHEET, PAGE_GAP, useRootVariable } from './layout';

// The page of a route on a phone: a sheet that floats over the map. A drag of the handle up gives the page the full
// window, a drag down gives it to the map. A page with little content makes a lower sheet: the map gets the room.

export type SheetPosition = 'half' | 'full';

// the full sheet leaves the round buttons at the top of the map free
const SHEET_HEIGHTS: Record<SheetPosition, string> = {
    half: `calc(${HALF_SHEET * 100}dvh - ${PAGE_GAP}px)`,
    full: `calc(100dvh - 4rem - ${PAGE_GAP}px)`,
};
// a pointer that moves less is a press, px
const PRESS_SLOP = 6;
// a sheet that is lower than this part of the window gives the window to the map
const LOWEST = 0.35;
// a sheet of a short page can be that low from the start: there the drag must take away this part of it
const LOWEST_OF_SHEET = 0.6;

export function PageSheet({
    position,
    onPosition,
    onFullMap,
    children,
}: {
    position: SheetPosition;
    onPosition: (position: SheetPosition) => void;
    onFullMap: () => void;
    children: ReactNode;
}) {
    const sheet = useRef<HTMLElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
    // the height under the finger, px; null while no finger holds the handle
    const [height, setHeight] = useState<number | null>(null);
    // the height of the sheet that shows all of its content, px
    const [natural, setNatural] = useState<number | null>(null);
    useLayoutEffect(() => {
        const [outer, view, inner] = [sheet.current, scroller.current, content.current];
        if (!outer || !view || !inner) {
            return;
        }
        // the difference is the handle and the border
        const measure = () => setNatural(outer.offsetHeight - view.clientHeight + inner.offsetHeight);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(inner);
        return () => observer.disconnect();
    }, []);
    // a height in CSS, not a max-height: only a height has a transition between the positions
    const heightOf = (at: SheetPosition) =>
        natural === null ? SHEET_HEIGHTS[at] : `min(${SHEET_HEIGHTS[at]}, ${natural}px)`;
    // the full sheet covers the map, so the things at the bottom of the map stay where they are in the usual position
    useRootVariable('--sheet-inset', `calc(${heightOf('half')} + ${PAGE_GAP}px)`);
    // the controls of the map have no place above the sheet: they go away until the full map (index.css)
    useEffect(() => {
        document.documentElement.dataset.routeSheet = '';
        return () => {
            delete document.documentElement.dataset.routeSheet;
        };
    }, []);

    const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { y: event.clientY, height: sheet.current?.offsetHeight ?? 0, moved: false };
    };
    const onPointerMove = (event: PointerEvent) => {
        const from = drag.current;
        if (!from) {
            return;
        }
        const up = from.y - event.clientY;
        from.moved ||= Math.abs(up) > PRESS_SLOP;
        if (from.moved) {
            setHeight(from.height + up);
        }
    };
    const onPointerEnd = () => {
        if (drag.current?.moved && height !== null) {
            const part = height / window.innerHeight;
            if (height < Math.min(LOWEST * window.innerHeight, LOWEST_OF_SHEET * drag.current.height)) {
                onFullMap();
            } else {
                onPosition(part > (HALF_SHEET + 1) / 2 ? 'full' : 'half');
            }
        }
        setHeight(null);
    };
    const onClick = () => {
        // the click after a drag; a click of the keyboard has no pointer before it
        const dragged = drag.current?.moved === true;
        drag.current = null;
        if (!dragged) {
            onPosition(position === 'half' ? 'full' : 'half');
        }
    };
    return (
        <aside
            ref={sheet}
            aria-label="Route"
            data-testid="route-page"
            data-position={position}
            className={cn(
                'glass absolute inset-x-3 bottom-3 z-20 flex min-h-24 flex-col overflow-hidden rounded-lg [--glass:var(--glass-dense)]',
                height === null && 'transition-[height] duration-200 motion-reduce:transition-none',
            )}
            style={{ height: height === null ? heightOf(position) : `min(${heightOf('full')}, ${height}px)` }}
        >
            <button
                type="button"
                aria-label="Resize the panel"
                className="flex h-7 shrink-0 touch-none items-center justify-center touch:h-11"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onClick={onClick}
            >
                <span className="h-1 w-9 rounded-full bg-muted-foreground/40" />
            </button>
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div ref={content} className="flex flex-col gap-3 px-4 pb-4">
                    {children}
                </div>
            </div>
        </aside>
    );
}
