import { ChevronDownIcon, ChevronUpIcon, LoaderCircleIcon, RotateCwIcon, XIcon } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { useBottomPanels } from '@/bottom-panels';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LabelTooltip } from '@/components/ui/tooltip';
import { config } from '@/config';
import { cn } from '@/lib/utils';
import { useSharedTrack } from '@/shared-route/shared';
import { useAppStore } from '@/state/context';
import type { ProfileData } from '@/state/store';
import { formatLength } from '@/tracks/geometry';
import { trackColor } from '@/tracks/model';
import { useElevationProfile } from './context';
import { meters, profileSections } from './format';
import { ProfileGraph } from './ProfileGraph';
import { type ProfileStats, profileStats, SLOPE_CLASSES, SLOPE_STEPS } from './profile';

// The elevation profile panel (design add-web-elevation-profile, «Где живёт профиль»): full width at the bottom, or the
// left half next to a panorama, the height is in bottom-panels.ts; the attribution and the toasts go above it by --bottom-inset (App). The header takes the
// place of the profile button (MapActions) while the panel is open: the name, four numbers, the other numbers behind a
// button, the cross at the right end (design profile-cleanup). On a phone the numbers are a second line.

interface StatItem {
    key: string;
    // the visible label; the sign «↑» or «↓» has a name for the screen reader in name
    label: string;
    name?: string;
    value: string;
}

// The four numbers of the header (owner 2026-12-14, the report of the design audit), in the order of the track card; the
// path first, then the heights
function mainStats(stats: ProfileStats): StatItem[] {
    const distance = { key: 'distance', label: '', name: 'Distance', value: formatLength(stats.distance) };
    if (stats.noData) {
        return [distance];
    }
    const approx = stats.missing ? '~' : '';
    return [
        distance,
        { key: 'ascent', label: '↑', name: 'Ascent', value: approx + meters(stats.ascent) },
        { key: 'descent', label: '↓', name: 'Descent', value: approx + meters(stats.descent) },
        { key: 'max', label: 'Max', value: meters(stats.max) },
    ];
}

function moreStats(stats: ProfileStats): StatItem[] {
    if (stats.noData) {
        return [];
    }
    const slope = (value: ProfileStats['ascentSlope']) => (value ? `${value.avg}% / ${value.max}%` : '-');
    return [
        { key: 'ascent-slope', label: 'Avg / max ascent', value: slope(stats.ascentSlope) },
        { key: 'descent-slope', label: 'Avg / max descent', value: slope(stats.descentSlope) },
        { key: 'min', label: 'Min', value: meters(stats.min) },
        { key: 'start', label: 'Start', value: (stats.approxStart ? '~' : '') + meters(stats.start) },
        { key: 'finish', label: 'Finish', value: (stats.approxEnd ? '~' : '') + meters(stats.end) },
    ];
}

function StatList({ name, items }: { name: string; items: StatItem[] }) {
    return (
        // a long line scrolls on a phone
        <dl
            className="flex min-w-0 items-baseline gap-x-3 overflow-x-auto whitespace-nowrap text-xs [scrollbar-width:none]"
            data-stats={name}
        >
            {items.map((item) => (
                <div key={item.key} className="flex gap-1">
                    <dt className={item.label ? 'text-muted-foreground' : 'sr-only'}>
                        {item.label && item.name ? (
                            <>
                                <span aria-hidden="true">{item.label}</span>
                                <span className="sr-only">{item.name}</span>
                            </>
                        ) : (
                            item.label || item.name
                        )}
                    </dt>
                    <dd className="font-medium tabular-nums" data-stat={item.key}>
                        {item.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

// the numbers of the selected section, otherwise of the full profile
function useStats(data: ProfileData | null): ProfileStats | null {
    const selection = useAppStore((state) => state.profileSelection);
    return useMemo(() => {
        if (!data?.values) {
            return null;
        }
        if (!selection) {
            return profileStats(data.samples, data.values);
        }
        return profileStats(data.samples, data.values, Math.round(selection[0]), Math.round(selection[1]));
    }, [data, selection]);
}

// The legend of the slope steps (design slope-profile, «Легенда — шкала в строке атрибуции»): swatches in a row with
// the thresholds between them, which is shorter than a label at each step; the steps in words are in aria-label and
// title
const SLOPE_RANGES = [
    `under ${SLOPE_STEPS[0]}%`,
    ...SLOPE_STEPS.slice(1).map((step, i) => `${SLOPE_STEPS[i]}–${step}%`),
    `${SLOPE_STEPS[SLOPE_STEPS.length - 1]}% and steeper`,
];
const SLOPE_LEGEND = `Slope: ${SLOPE_RANGES.join(', ')}`;

function SlopeLegend() {
    return (
        <div
            className="flex items-center gap-0.5 text-[10px] text-muted-foreground tabular-nums leading-none"
            role="img"
            aria-label={SLOPE_LEGEND}
            title={SLOPE_LEGEND}
        >
            {SLOPE_CLASSES.map((step, i) => (
                <Fragment key={step.swatch}>
                    <span className={`block h-2 w-3 rounded-[2px] ${step.swatch}`} />
                    {i < SLOPE_STEPS.length && <span>{SLOPE_STEPS[i]}</span>}
                </Fragment>
            ))}
            <span>%</span>
        </div>
    );
}

// the targets of 44 px go over the panel margin and over the numbers: the header keeps its height, the graph too
const TALL_TARGET = 'touch:-mt-2 touch:-mb-3';

// The graph with the legend and the source of the data: the panel at the bottom and the panel of a shared route
// (SharedRoute.tsx) show it. The parent gives the height.
export function ProfileBody({ data }: { data: ProfileData | null }) {
    const profile = useElevationProfile();
    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
            <div className="relative min-h-0 flex-1">
                {data?.error && (
                    <div
                        className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 rounded-md bg-background/90 px-2 py-1 text-destructive text-xs"
                        role="alert"
                    >
                        <span className="min-w-0 flex-1">Failed to get elevation data: {data.error}</span>
                        <Button size="xs" variant="outline" onClick={profile.retry}>
                            <RotateCwIcon />
                            Retry
                        </Button>
                    </div>
                )}
                {data?.values ? (
                    <ProfileGraph data={data} />
                ) : (
                    !data?.error && (
                        <div className="flex h-full items-center justify-center text-muted-foreground text-xs">
                            Loading elevation…
                        </div>
                    )
                )}
            </div>
            <div className="flex items-center gap-2">
                {/* the legend shows while the graph has a fill: without elevation data there are no sections */}
                {data?.values && profileSections(data).length > 0 && <SlopeLegend />}
                <a
                    className="ml-auto truncate text-[10px] text-muted-foreground leading-none hover:underline"
                    href={config.elevationsAttribution.url}
                    // on a phone the label is cut next to the legend
                    title={`Elevation data: ${config.elevationsAttribution.text}`}
                    target="_blank"
                    rel="noreferrer"
                >
                    Elevation data: {config.elevationsAttribution.text}
                </a>
            </div>
        </div>
    );
}

export function ElevationProfile() {
    const profile = useElevationProfile();
    const target = useAppStore((state) => state.profile);
    const data = useAppStore((state) => state.profileData);
    const track = useAppStore((state) => state.tracks.find((item) => item.id === state.profile?.trackId));
    const selection = useAppStore((state) => state.profileSelection);
    const stats = useStats(data);
    const [expanded, setExpanded] = useState(false);
    const { profileHeight, sideBySide } = useBottomPanels();
    // the panel of a shared route has the graph in it
    const shared = useSharedTrack() !== null;
    if (!target || !track || shared) {
        return null;
    }
    const title =
        target.segment !== null && track.segments.length > 1
            ? `${track.name}, segment ${target.segment + 1}`
            : track.name;
    const updating = data?.updating ?? true;
    let note = '';
    if (stats?.noData) {
        note = 'No elevation data';
    } else if (stats?.missing) {
        note = 'Some elevation data missing';
    }
    const more = stats ? moreStats(stats) : [];
    return (
        <Card
            size="sm"
            // more opaque than the other glass: the graph and the numbers stay readable above a colorful map
            className={cn(
                'pointer-events-auto absolute bottom-3 left-3 z-10 gap-1 px-3 py-2 [--glass:var(--glass-dense)]',
                // animation-duration, not duration: duration also starts a transition of all properties, and the panel
                // would change its width slowly when a panorama opens next to it
                'animate-in fade-in-0 slide-in-from-bottom-4 animation-duration-200 motion-reduce:animate-none',
                sideBySide ? 'right-[calc(50%+0.375rem)]' : 'right-3',
            )}
            style={{ height: profileHeight }}
            data-testid="elevation-profile"
            role="region"
            aria-label="Elevation profile"
        >
            <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-0.5 sm:flex-nowrap">
                <div className="flex min-w-0 flex-1 items-center gap-x-2 sm:max-w-fit">
                    <span
                        className="block h-1.5 w-4 shrink-0 rounded-full"
                        style={{ backgroundColor: trackColor(track.color) }}
                    />
                    <span className="min-w-0 truncate font-medium text-sm" title={title}>
                        {title}
                    </span>
                    {updating && (
                        <LoaderCircleIcon className="size-3.5 shrink-0 animate-spin" aria-label="Loading elevation" />
                    )}
                </div>
                {stats && (
                    <div className="order-last flex min-w-0 basis-full items-baseline gap-x-3 text-xs sm:order-none sm:basis-auto">
                        {selection && <span className="font-medium text-amber-700">Selection</span>}
                        <StatList name="main" items={mainStats(stats)} />
                        {note && (
                            <span className="truncate text-amber-700" data-testid="profile-note">
                                {note}
                            </span>
                        )}
                    </div>
                )}
                {/* the buttons stay at the right end of the header: the cross of before was in the middle of a wide
                    panel, and the users did not find it (owner 2026-10-30) */}
                <div className="ml-auto flex shrink-0 items-center gap-1">
                    {more.length > 0 && (
                        <Button
                            size="xs"
                            variant="ghost"
                            className={TALL_TARGET}
                            aria-expanded={expanded}
                            onClick={() => setExpanded(!expanded)}
                        >
                            {expanded ? 'Less' : 'More'}
                            {expanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
                        </Button>
                    )}
                    <LabelTooltip label="Close elevation profile" side="top">
                        <Button
                            size="icon-xs"
                            variant="ghost"
                            className={cn(TALL_TARGET, 'touch:-mr-3')}
                            aria-label="Close elevation profile"
                            onClick={profile.close}
                        >
                            <XIcon className="size-4" />
                        </Button>
                    </LabelTooltip>
                </div>
            </div>
            {expanded && more.length > 0 && <StatList name="more" items={more} />}
            <ProfileBody data={data} />
        </Card>
    );
}
