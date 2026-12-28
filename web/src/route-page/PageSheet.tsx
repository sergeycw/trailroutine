import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { HALF_SHEET, useRootVariable } from './layout';

// The page of a route on a phone: a sheet under the map. A drag of the handle up gives the page the full window, a
// drag down gives it to the map.

export type SheetPosition = 'half' | 'full';

const SHEET_HEIGHTS: Record<SheetPosition, string> = {
    half: `${HALF_SHEET * 100}dvh`,
    full: 'calc(100dvh - 3.5rem)',
};
// a pointer that moves less is a press, px
const PRESS_SLOP = 6;
// a sheet that is lower than this part of the window gives the window to the map
const LOWEST = 0.35;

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
    const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
    // the height under the finger, px; null while no finger holds the handle
    const [height, setHeight] = useState<number | null>(null);
    // the full sheet covers the map, so the things at the bottom of the map stay where they are in the usual position
    useRootVariable('--sheet-inset', SHEET_HEIGHTS.half);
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
            if (part < LOWEST) {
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
                'absolute inset-x-0 bottom-0 z-20 flex max-h-[calc(100dvh-3.5rem)] min-h-24 flex-col rounded-t-xl bg-background shadow-[0_-4px_24px_rgb(0_0_0/0.18)]',
                height === null && 'transition-[height] duration-200 motion-reduce:transition-none',
            )}
            style={{ height: height === null ? SHEET_HEIGHTS[position] : `${height}px` }}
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
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                {children}
            </div>
        </aside>
    );
}
