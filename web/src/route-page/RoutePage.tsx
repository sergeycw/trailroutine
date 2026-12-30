import { ArrowLeftIcon, DownloadIcon, ListPlusIcon, Maximize2Icon, XIcon } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useBottomPanels } from '@/bottom-panels';
import { ROUND_BUTTON } from '@/components/round-button';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useElevationProfile } from '@/elevation/context';
import { ProfileBody } from '@/elevation/ElevationProfile';
import { meters } from '@/elevation/format';
import { profileStats } from '@/elevation/profile';
import { RouteView3d } from '@/route-3d/RouteView3d';
import { getActivity } from '@/routing/brouter';
import { formatDuration } from '@/routing/format';
import { routeActivity, routePending, routeStats } from '@/routing/line';
import { useAppStore } from '@/state/context';
import type { LinkPage, ProfileData } from '@/state/store';
import { trackBounds } from '@/tracks/actions';
import { useTrackActions } from '@/tracks/actions-context';
import { formatLength, tracksLength } from '@/tracks/geometry';
import { isReceived, type LatLng, type Track, trackColor, type Waypoint } from '@/tracks/model';
import { useRoutePage } from './context';
import { Description } from './Description';
import { PAGE_GAP, PAGE_WIDTH, useRootVariable, useSheet } from './layout';
import { PageSheet, type SheetPosition } from './PageSheet';
import { isPageHidden, usePageTrack } from './page';
import { usePagePhotos } from './page-photos';
import { nearestOnLine } from './place';
import { RoutePhotos } from './RoutePhotos';
import { RouteTitle } from './RouteTitle';

// The page of one route (spec route-page; design route-page): its numbers, photos, description, elevation profile and
// points next to the live map. It is for a route that came by a link: `Add to tracks` puts it in the list and gives the
// map with its card (TrackCard.tsx), and an added one opens its page again from that card. Only to read: the author
// writes the description and removes photos in the dialog «Share route» (ShareRouteDialog.tsx).

// a waypoint gets a distance and an elevation only when the line goes past it, m
const NEAR_LINE = 200;
// a press on a waypoint does not move the map farther away than this, MapLibre zoom
const WAYPOINT_ZOOM = 14;
// the profile card of the full map on a phone with its margins
const FULL_MAP_PROFILE = '11.5rem';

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

// The numbers of the profile and of the router: the profile has the highest point, the router has the travel time
// (design live-route-stats). Without the profile, the router gives the ascent and the descent
function Figures({ track, data }: { track: Track; data: ProfileData | null }) {
    const routed = routeStats(track.segments, track.routes);
    const stats = useMemo(
        () => (data?.samples && data.values ? profileStats(data.samples, data.values) : null),
        [data],
    );
    const known = stats && !stats.noData ? stats : null;
    const pending = track.routes?.some(routePending) ?? false;
    const height = (value: number | null | undefined) => (value === null || value === undefined ? null : meters(value));
    const activity = routed ? getActivity(routeActivity(track.routes)) : null;
    return (
        <div className="flex shrink-0 flex-col gap-1" data-testid="route-figures">
            {/* all four numbers take the full width, as the photos below them */}
            <dl className="flex flex-wrap gap-x-6 gap-y-2 has-[>:nth-child(4)]:justify-between has-[>:nth-child(4)]:gap-x-3">
                <Figure label="Length" value={`${pending ? '≈ ' : ''}${formatLength(tracksLength(track.segments))}`} />
                <Figure label="Ascent" value={height(known?.ascent ?? routed?.ascent)} />
                <Figure label="Descent" value={height(known?.descent ?? routed?.descent)} />
                <Figure label="Highest" value={height(known?.max)} />
            </dl>
            {routed && (
                <p className="text-muted-foreground text-xs tabular-nums">
                    {formatDuration(routed.time)}
                    {activity && ` · ${activity.title}`}
                </p>
            )}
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
        <section className="shrink-0">
            <h3 className="mb-1 font-medium text-muted-foreground text-xs">Waypoints</h3>
            <ul>
                {points.map((point, index) => (
                    // two waypoints can have the same name and place
                    // biome-ignore lint/suspicious/noArrayIndexKey: the order of the points does not change on the page
                    <li key={index}>
                        <button
                            type="button"
                            className="-mx-2 flex min-h-6 w-[calc(100%+1rem)] items-center gap-3 rounded-sm px-2 text-left text-sm hover:bg-accent touch:min-h-11"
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

function BackButton({ round }: { round?: boolean }) {
    const page = useRoutePage();
    return (
        <LabelTooltip label="Back to the map" side="bottom">
            <Button
                variant="ghost"
                size={round ? 'icon-lg' : 'icon'}
                className={round ? `${ROUND_BUTTON} absolute top-3 left-3 z-20` : 'shrink-0'}
                aria-label="Back to the map"
                onClick={page.close}
            >
                <ArrowLeftIcon />
            </Button>
        </LabelTooltip>
    );
}

// The row of actions. The panel and the sheet only give it a place: the set of the buttons changes here
function Actions({ track }: { track: Track }) {
    const page = useRoutePage();
    const actions = useTrackActions();
    return (
        <div className="flex shrink-0 items-center gap-1.5 max-sm:w-full">
            {isReceived(track) && (
                <Button className="max-sm:flex-1" onClick={() => page.save(track)}>
                    <ListPlusIcon />
                    Add to tracks
                </Button>
            )}
            <Button variant="secondary" onClick={() => void actions.saveGpx(track)}>
                {/* buttons for a finger are wider, and the narrow page has no room for the icon */}
                <DownloadIcon className="touch:hidden" />
                GPX
            </Button>
        </div>
    );
}

function Content({
    track,
    sheet,
    onShowPoint,
}: {
    track: Track;
    sheet: boolean;
    onShowPoint: (point: LatLng) => void;
}) {
    const data = useAppStore((state) => (state.profile?.trackId === track.id ? state.profileData : null));
    const { photos, searching, few } = usePagePhotos(track);
    const hasLines = track.segments.some((points) => points.length > 1);
    return (
        <>
            <RouteTitle name={track.name} />
            {hasLines && <Figures track={track} data={data} />}
            {sheet && <Actions track={track} />}
            <RoutePhotos
                photos={photos}
                searching={searching && photos.length === 0}
                data={data}
                onShowPoint={onShowPoint}
            />
            {hasLines && few && (
                <RouteView3d
                    key={track.id}
                    segments={track.segments}
                    color={trackColor(track.color)}
                    name={track.name}
                    className="-mx-2 aspect-2/1"
                />
            )}
            <Description track={track} />
            {hasLines && (
                <div className="flex h-44 shrink-0 flex-col">
                    <ProfileBody data={data} />
                </div>
            )}
            {track.points.length > 0 && <Waypoints points={track.points} data={data} onShow={onShowPoint} />}
        </>
    );
}

// header: the row that stays in its place while the page scrolls
function Panel({ header, children }: { header?: ReactNode; children: ReactNode }) {
    // the scale, the attribution and the panorama stand to the right of the page with their own margins (index.css)
    useRootVariable('--page-inset', `calc(${PAGE_WIDTH} + ${PAGE_GAP}px)`);
    return (
        <aside
            aria-label="Route"
            data-testid="route-page"
            className="glass absolute top-3 left-3 z-20 flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-lg [--glass:var(--glass-dense)]"
            style={{ width: PAGE_WIDTH }}
        >
            {header && <div className="flex shrink-0 items-center justify-between gap-1.5 px-2 pt-2">{header}</div>}
            <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-2.5 pb-3.5">
                {children}
            </div>
        </aside>
    );
}

// A phone: the map in the full window with the profile under it
function FullMap({ track, hasLines, onClose }: { track: Track; hasLines: boolean; onClose: () => void }) {
    const data = useAppStore((state) => (state.profile?.trackId === track.id ? state.profileData : null));
    useRootVariable('--sheet-inset', hasLines ? FULL_MAP_PROFILE : '0px');
    return (
        <>
            <LabelTooltip label="Close the full-screen map" side="bottom">
                <Button
                    variant="ghost"
                    size="icon-lg"
                    className={`${ROUND_BUTTON} absolute top-3 left-3 z-20`}
                    aria-label="Close the full-screen map"
                    onClick={onClose}
                >
                    <XIcon />
                </Button>
            </LabelTooltip>
            {hasLines && (
                <div className="glass absolute inset-x-3 bottom-3 z-10 flex h-42 flex-col rounded-lg px-3 py-2 [--glass:var(--glass-dense)]">
                    <ProfileBody data={data} />
                </div>
            )}
        </>
    );
}

function TrackPage({ track }: { track: Track }) {
    const profile = useElevationProfile();
    const requestBounds = useAppStore((state) => state.requestBounds);
    const zoom = useAppStore((state) => state.view.zoom);
    const fullMap = useAppStore((state) => state.fullMap);
    const setFullMap = useAppStore((state) => state.setFullMap);
    const { panorama } = useBottomPanels();
    const sheet = useSheet();
    const [position, setPosition] = useState<SheetPosition>('half');
    const hasLines = track.segments.some((points) => points.length > 1);

    // the panel at the bottom does not show while the page is on the screen (ElevationProfile.tsx)
    useEffect(() => {
        if (!hasLines) {
            return;
        }
        profile.openWithPage(track.id);
        return () => profile.close();
    }, [profile, track.id, hasLines]);

    const onShowPoint = ({ lat, lng }: LatLng) => {
        // in the full position the sheet covers the map
        setPosition('half');
        requestBounds({ west: lng, east: lng, south: lat, north: lat }, Math.max(zoom, WAYPOINT_ZOOM));
    };
    // the free part of the map changes, so the line gets its place again
    const showFullMap = (shown: boolean) => {
        setPosition('half');
        setFullMap(shown);
        const bounds = trackBounds([track]);
        if (bounds) {
            requestBounds(bounds);
        }
    };
    const content = <Content track={track} sheet={sheet} onShowPoint={onShowPoint} />;
    if (!sheet) {
        const header = (
            <>
                <BackButton />
                <Actions track={track} />
            </>
        );
        return <Panel header={header}>{content}</Panel>;
    }
    // a phone has no place for the sheet and the panorama together
    if (panorama) {
        return null;
    }
    if (fullMap) {
        return <FullMap track={track} hasLines={hasLines} onClose={() => showFullMap(false)} />;
    }
    return (
        <>
            <BackButton round />
            <LabelTooltip label="Full-screen map" side="bottom">
                <Button
                    variant="ghost"
                    size="icon-lg"
                    className={`${ROUND_BUTTON} absolute top-3 right-3 z-20`}
                    aria-label="Full-screen map"
                    onClick={() => showFullMap(true)}
                >
                    <Maximize2Icon />
                </Button>
            </LabelTooltip>
            <PageSheet position={position} onPosition={setPosition} onFullMap={() => showFullMap(true)}>
                {content}
            </PageSheet>
        </>
    );
}

const LINK_TEXTS: Record<LinkPage['state'], string> = {
    loading: 'Loading the route…',
    missing: 'Route not found',
    failed: 'The route did not load',
};

function LinkStatePage({ link }: { link: LinkPage }) {
    const page = useRoutePage();
    const sheet = useSheet();
    const content = (
        <div className="flex flex-col items-center justify-center gap-4 py-8 text-center" role="status">
            <p className={link.state === 'loading' ? 'text-muted-foreground text-sm' : 'font-heading text-xl'}>
                {LINK_TEXTS[link.state]}
            </p>
            {link.state === 'failed' && <Button onClick={() => void page.openKey(link.key)}>Try again</Button>}
            {link.state !== 'loading' && (
                <Button variant={link.state === 'failed' ? 'ghost' : 'default'} onClick={page.close}>
                    Open the map
                </Button>
            )}
        </div>
    );
    if (!sheet) {
        return <Panel>{content}</Panel>;
    }
    return (
        <PageSheet position="half" onPosition={() => {}} onFullMap={page.close}>
            {content}
        </PageSheet>
    );
}

export function RoutePage() {
    const page = useAppStore((state) => state.routePage);
    const hidden = useAppStore(isPageHidden);
    const track = usePageTrack();
    if (hidden || !page) {
        return null;
    }
    if (!('trackId' in page)) {
        return <LinkStatePage link={page} />;
    }
    // a new page for a new track: the scroll place and the open field belong to one track
    return track ? <TrackPage key={track.id} track={track} /> : null;
}
