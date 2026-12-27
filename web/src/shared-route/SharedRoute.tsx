import { DownloadIcon, LinkIcon, PencilIcon, XIcon } from 'lucide-react';
import { type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useBottomPanels } from '@/bottom-panels';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useElevationProfile } from '@/elevation/context';
import { ProfileBody } from '@/elevation/ElevationProfile';
import { meters } from '@/elevation/format';
import { profileStats } from '@/elevation/profile';
import { cn } from '@/lib/utils';
import { useRouteEditing } from '@/routing/editing-context';
import { formatDuration } from '@/routing/format';
import { routeStats } from '@/routing/line';
import { useAppStore } from '@/state/context';
import type { ProfileData } from '@/state/store';
import { useTrackActions } from '@/tracks/actions-context';
import { formatLength, tracksLength } from '@/tracks/geometry';
import type { LatLng, Track, Waypoint } from '@/tracks/model';
import { nearestOnLine } from './place';
import { RoutePhotos } from './RoutePhotos';
import { useSharedTrack, useSheet } from './shared';

// The panel that a person sees who opens a link to one route (spec tracks, «Panel of a shared route»; design
// shared-route-page): the name, the numbers, the description of the author, the elevation profile and the waypoints.
// On a computer it is at the left of the map, on a phone it is a sheet at the bottom. The map stays live.

// a waypoint gets a distance and an elevation only when the line goes past it, m
const NEAR_LINE = 200;
// a press on a waypoint does not move the map farther away than this, MapLibre zoom
const WAYPOINT_ZOOM = 14;

type Position = 'peek' | 'half' | 'full';
const POSITIONS: Position[] = ['peek', 'half', 'full'];
// half is also HALF_SHEET in shared.ts
const SHEET_HEIGHTS: Record<Position, string> = {
    peek: '11rem',
    half: '54dvh',
    full: 'calc(100dvh - 2.75rem)',
};
// a pointer that moves less is a press, px
const PRESS_SLOP = 6;

function useRootVariable(name: string, value: string) {
    useEffect(() => {
        const root = document.documentElement;
        root.style.setProperty(name, value);
        return () => {
            root.style.removeProperty(name);
        };
    }, [name, value]);
}

function Figure({ label, value }: { label: string; value: string | null }) {
    if (value === null) {
        return null;
    }
    return (
        <div className="flex min-w-0 flex-col">
            <dd className="order-1 font-semibold text-base tabular-nums">{value}</dd>
            <dt className="order-2 text-muted-foreground text-xs">{label}</dt>
        </div>
    );
}

// «4.2 km · 1830 m»: the place of the waypoint on the line, from the nearest point of the profile
function placeOnLine(point: LatLng, data: ProfileData | null): string {
    const nearest = nearestOnLine(point, data, NEAR_LINE);
    if (nearest < 0 || !data?.samples) {
        return '';
    }
    const elevation = data.values?.[nearest] ?? null;
    const parts = [formatLength(data.samples.distances[nearest])];
    if (elevation !== null) {
        parts.push(meters(elevation));
    }
    return parts.join(' · ');
}

function Waypoints({
    points,
    data,
    onShow,
}: {
    points: readonly Waypoint[];
    data: ProfileData | null;
    onShow: (point: Waypoint) => void;
}) {
    const places = useMemo(() => points.map((point) => placeOnLine(point, data)), [points, data]);
    return (
        <section>
            <h3 className="mb-1 font-medium text-muted-foreground text-xs">Waypoints</h3>
            <ul>
                {points.map((point, index) => (
                    // two waypoints can have the same name and place
                    // biome-ignore lint/suspicious/noArrayIndexKey: the list of a shared route does not change its order
                    <li key={index}>
                        <button
                            type="button"
                            className="-mx-2 flex min-h-6 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 text-left text-sm hover:bg-accent touch:min-h-11"
                            onClick={() => onShow(point)}
                        >
                            <span className="min-w-0 flex-1 truncate">{point.name || 'Unnamed point'}</span>
                            <span className="shrink-0 text-muted-foreground text-xs tabular-nums">{places[index]}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Content({ track, onShowPoint }: { track: Track; onShowPoint: (point: LatLng) => void }) {
    const actions = useTrackActions();
    const editing = useRouteEditing();
    const data = useAppStore((state) => state.profileData);
    const select = useAppStore((state) => state.selectTrack);
    const setSharedRoute = useAppStore((state) => state.setSharedRoute);
    const sheet = useSheet();
    const hasLines = track.segments.some((points) => points.length > 1);
    const routed = routeStats(track.segments, track.routes);
    const stats = useMemo(
        () => (data?.samples && data.values ? profileStats(data.samples, data.values) : null),
        [data],
    );
    const known = stats && !stats.noData ? stats : null;
    const ascent = known?.ascent ?? routed?.ascent ?? null;
    const highest = known?.max ?? null;
    const onClose = () => {
        setSharedRoute(null);
        select(track.id);
    };
    const onEdit = () => {
        setSharedRoute(null);
        editing.edit(track.id);
    };
    const photos = track.photos && track.photos.length > 0 && (
        <RoutePhotos photos={track.photos} data={data} onShowPoint={onShowPoint} />
    );
    return (
        <>
            <div className="flex items-start gap-2">
                <h2 className="min-w-0 flex-1 break-words font-heading font-medium text-xl leading-tight">
                    {track.name}
                </h2>
                <LabelTooltip label="Close" side="bottom">
                    <Button
                        size="icon-sm"
                        variant="ghost"
                        className="-mt-1 -mr-1 touch:-mt-2.5"
                        aria-label="Close"
                        onClick={onClose}
                    >
                        <XIcon />
                    </Button>
                </LabelTooltip>
            </div>
            {hasLines && (
                <dl className="flex flex-wrap gap-x-6 gap-y-2">
                    <Figure label="Distance" value={formatLength(tracksLength(track.segments))} />
                    <Figure label="Ascent" value={ascent === null ? null : meters(ascent)} />
                    <Figure label="Time" value={routed ? formatDuration(routed.time) : null} />
                    <Figure label="Highest" value={highest === null ? null : meters(highest)} />
                </dl>
            )}
            <div className="flex flex-wrap gap-2">
                {hasLines && (
                    <Button size="sm" onClick={onEdit}>
                        <PencilIcon />
                        Edit a copy
                    </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => void actions.saveGpx(track)}>
                    <DownloadIcon />
                    GPX
                </Button>
                <Button size="sm" variant="outline" onClick={() => void actions.copyTrackLink(track)}>
                    <LinkIcon />
                    Copy link
                </Button>
            </div>
            {/* in the sheet a long description would push the photos out of the middle position */}
            {sheet && photos}
            {track.description && (
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{track.description}</p>
            )}
            {!sheet && photos}
            {hasLines && (
                <div className="flex h-44 shrink-0 flex-col">
                    <ProfileBody data={data} />
                </div>
            )}
            {track.points.length > 0 && <Waypoints points={track.points} data={data} onShow={onShowPoint} />}
        </>
    );
}

function SidePanel({ children }: { children: ReactNode }) {
    // The scale and the attribution stay at the left edge of the map: the full height of the panel leaves 5.25rem at the
    // bottom for the two of them (72 px, index.css) and a gap of 12 px
    return (
        <aside
            aria-label="Shared route"
            className="absolute top-3 left-3 z-10 flex max-h-[calc(100dvh-6rem-var(--bottom-inset))] w-[min(25rem,50vw)] flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl bg-background p-5 shadow-lg"
        >
            {children}
        </aside>
    );
}

function Sheet({
    position,
    onPosition,
    children,
}: {
    position: Position;
    onPosition: (position: Position) => void;
    children: ReactNode;
}) {
    const sheet = useRef<HTMLElement>(null);
    const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
    // the height under the finger, px; null while no finger holds the handle
    const [height, setHeight] = useState<number | null>(null);
    // the full sheet covers the map, so the things at the bottom of the map stay where they are in the middle position
    useRootVariable('--sheet-inset', SHEET_HEIGHTS[position === 'peek' ? 'peek' : 'half']);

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
            const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
            const heights: Record<Position, number> = {
                peek: 11 * rem,
                half: window.innerHeight * 0.54,
                full: window.innerHeight - 2.75 * rem,
            };
            const away = (candidate: Position) => Math.abs(heights[candidate] - height);
            onPosition(POSITIONS.reduce((best, candidate) => (away(candidate) < away(best) ? candidate : best)));
        }
        setHeight(null);
    };
    const onClick = () => {
        // the click after a drag; a click of the keyboard has no pointer before it
        const dragged = drag.current?.moved === true;
        drag.current = null;
        if (!dragged) {
            onPosition(POSITIONS[(POSITIONS.indexOf(position) + 1) % POSITIONS.length]);
        }
    };
    return (
        <aside
            ref={sheet}
            aria-label="Shared route"
            data-position={position}
            className={cn(
                'absolute inset-x-0 bottom-0 z-20 flex max-h-[calc(100dvh-2.75rem)] min-h-24 flex-col rounded-t-3xl bg-background shadow-[0_-4px_24px_rgb(0_0_0/0.18)]',
                height === null && 'transition-[height] duration-200',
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
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                {children}
            </div>
        </aside>
    );
}

function Panel({ track }: { track: Track }) {
    const profile = useElevationProfile();
    const requestBounds = useAppStore((state) => state.requestBounds);
    const zoom = useAppStore((state) => state.view.zoom);
    const { panorama } = useBottomPanels();
    const sheet = useSheet();
    const [position, setPosition] = useState<Position>('half');
    const hasLines = track.segments.some((points) => points.length > 1);

    // the panel at the bottom does not show while this panel is on the screen (ElevationProfile.tsx)
    useEffect(() => {
        if (!hasLines) {
            return;
        }
        profile.open(track.id);
        return () => profile.close();
    }, [profile, track.id, hasLines]);

    const onShowPoint = ({ lat, lng }: LatLng) => {
        // in the full position the sheet covers the map
        setPosition((current) => (current === 'full' ? 'half' : current));
        requestBounds({ west: lng, east: lng, south: lat, north: lat }, Math.max(zoom, WAYPOINT_ZOOM));
    };
    const content = <Content track={track} onShowPoint={onShowPoint} />;
    if (!sheet) {
        return <SidePanel>{content}</SidePanel>;
    }
    // a phone has no place for the sheet and the panorama together
    if (panorama) {
        return null;
    }
    return (
        <Sheet position={position} onPosition={setPosition}>
            {content}
        </Sheet>
    );
}

export function SharedRoute() {
    const track = useSharedTrack();
    return track && <Panel key={track.id} track={track} />;
}
