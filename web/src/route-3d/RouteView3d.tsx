import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { LatLng } from '@/tracks/model';
import { type DrawView, type RouteViewPicture, usePlanRouteView } from './context';

// A 3D view of the terrain with the route (spec route-page, «3D view of a route»): a still picture for a route with few
// photos. A flat route and each failure (no WebGL, no network, a slow one) leave no block and no message: the reader
// did not ask for the picture.

// a sharper picture loads more tiles and shows nothing more: a pixel of the imagery is 10 m
const MAX_PIXEL_RATIO = 2;

// key: another route needs another component, or it shows the old picture until its own is ready
export function RouteView3d({
    segments,
    color,
    name,
    className,
}: {
    segments: readonly (readonly LatLng[])[];
    color: string;
    name?: string;
    // the size of the picture
    className: string;
}) {
    const plan = usePlanRouteView();
    const place = useRef<HTMLDivElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const [draw, setDraw] = useState<DrawView | null>(null);
    const [picture, setPicture] = useState<RouteViewPicture | null>(null);

    useEffect(() => {
        const unmount = new AbortController();
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some(({ isIntersecting }) => isIntersecting)) {
                return;
            }
            observer.disconnect();
            plan(segments, unmount.signal)
                .catch(() => null)
                .then((next) => {
                    if (!unmount.signal.aborted) {
                        setDraw(() => next);
                    }
                });
        });
        if (place.current) {
            observer.observe(place.current);
        }
        return () => {
            observer.disconnect();
            unmount.abort();
        };
    }, [plan, segments]);

    useEffect(() => {
        if (!draw || !box.current) {
            return;
        }
        let current = true;
        const { clientWidth: width, clientHeight: height } = box.current;
        draw({ color, width, height, pixelRatio: Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO) }).then(
            (next) => current && setPicture(next),
            () => current && setDraw(null),
        );
        return () => {
            current = false;
        };
    }, [draw, color]);

    return (
        <>
            {/* stays in the page: a new line of the same route needs a new view. An element without a size takes a gap
                of the column, and the margin gives it back */}
            <div ref={place} className="-mb-4 shrink-0" />
            {draw && (
                <div
                    ref={box}
                    className={cn('relative shrink-0 overflow-hidden rounded-sm bg-muted', className)}
                    data-testid="route-3d"
                >
                    {picture && (
                        <>
                            <div
                                role="img"
                                aria-label={name ? `3D view of ${name}` : '3D view of the route'}
                                className="size-full [&>canvas]:size-full [&>canvas]:object-cover"
                                ref={(node) => node?.replaceChildren(picture.canvas)}
                            />
                            <p
                                className="absolute bottom-1.5 left-2 max-w-[calc(100%-1rem)] text-[10px] text-white leading-tight [text-shadow:0_0_3px_rgb(0_0_0/0.9)] [&_a]:hover:underline"
                                // biome-ignore lint/security/noDangerouslySetInnerHtml: constants of the layer catalog, with links
                                dangerouslySetInnerHTML={{ __html: picture.attribution }}
                            />
                        </>
                    )}
                </div>
            )}
        </>
    );
}
