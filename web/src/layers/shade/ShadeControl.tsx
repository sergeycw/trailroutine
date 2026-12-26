import { SunIcon } from 'lucide-react';
import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SHADE_MIN_ZOOM } from '@/layers/catalog';
import { isDate } from '@/layers/dated';
import { useAppStore, useAppStoreApi } from '@/state/context';
import { type Daylight, daylight, intoDaylight, sliderRange } from './sun';
import { formatMinutes, localTime, momentOf, type ShadeTime, zoneAt } from './zone';

const STEP = 5;

// The sun does not change in a visible way inside a tenth of a degree: a small move of the map does not count it again.
const tenth = (degrees: number) => Math.round(degrees * 10) / 10;

const dayLabel = (date: string) =>
    new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// The track of the slider: day and night parts. The center of the thumb does not reach the ends of the track, so the
// parts are placed on the way of the center (--shade-thumb is in index.css).
function trackGradient(parts: Daylight, from: number, to: number): string {
    const at = (minutes: number) => {
        const share = Math.min(Math.max((minutes - from) / (to - from), 0), 1);
        return `calc(var(--shade-thumb) / 2 + (100% - var(--shade-thumb)) * ${share.toFixed(4)})`;
    };
    const night = 'var(--color-shade-night)';
    const day = 'var(--color-shade-day)';
    const stops = parts.flatMap(([start, end]) => [
        `${night} ${at(start)}`,
        `${day} ${at(start)}`,
        `${day} ${at(end)}`,
        `${night} ${at(end)}`,
    ]);
    return `linear-gradient(to right, ${[night, ...stops, night].join(', ')})`;
}

// The date and the time of the mountain shade (design add-mountain-shade-layer). The time is the local time of the
// place in the map center: a move to another time zone keeps the date and the time on the clock.
export function ShadeControl({ now }: { now: () => Date }) {
    const store = useAppStoreApi();
    const shade = useAppStore((state) => state.shade);
    const lat = useAppStore((state) => tenth(state.view.lat));
    const lng = useAppStore((state) => tenth(state.view.lng));
    const far = useAppStore((state) => state.view.zoom < SHADE_MIN_ZOOM);

    useEffect(() => {
        let stale = false;
        // the exact center, not the rounded one: a border of time zones can be near
        const { view } = store.getState();
        void zoneAt(view.lat, view.lng).then((zone) => {
            if (stale) {
                return;
            }
            const { shade: current, setShade } = store.getState();
            if (current) {
                if (current.zone !== zone) {
                    setShade({ ...current, zone });
                }
                return;
            }
            const local = localTime(zone, now().getTime());
            const parts = daylight(momentOf({ ...local, minutes: 0 }), lat, lng);
            setShade({ ...local, minutes: intoDaylight(local.minutes, parts) });
        });
        return () => {
            stale = true;
        };
    }, [store, now, lat, lng]);

    if (far) {
        return (
            <div
                className="glass pointer-events-auto flex h-(--map-button) items-center gap-2 rounded-full px-3.5 text-sm"
                data-testid="shade-control"
            >
                <SunIcon className="size-4 shrink-0" aria-hidden="true" />
                Zoom in to see the shade
            </div>
        );
    }
    return shade && <ShadeTimeControl shade={shade} lat={lat} lng={lng} />;
}

function ShadeTimeControl({ shade, lat, lng }: { shade: ShadeTime; lat: number; lng: number }) {
    const setShade = useAppStore((state) => state.setShade);
    const [open, setOpen] = useState(false);
    const { zone, date, minutes } = shade;
    const parts = useMemo(() => daylight(momentOf({ zone, date, minutes: 0 }), lat, lng), [zone, date, lat, lng]);
    const range = sliderRange(parts);
    // a new date or place keeps the time, also when it is outside the new range
    const from = Math.floor(Math.min(range[0], minutes) / STEP) * STEP;
    const to = Math.floor(Math.max(range[1], minutes) / STEP) * STEP;
    const time = formatMinutes(minutes);

    const commitDate = (value: string) => {
        if (isDate(value) && value !== date) {
            setShade({ ...shade, date: value });
        }
    };

    return (
        <div className="shade-control glass pointer-events-auto" data-testid="shade-control">
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger
                    render={
                        <button
                            type="button"
                            className="flex h-full items-center gap-2 rounded-full font-medium text-sm tabular-nums"
                            data-testid="shade-date"
                        />
                    }
                >
                    <SunIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only">Date of the shade</span>
                    {dayLabel(date)}
                </PopoverTrigger>
                <PopoverContent side="top" className="w-auto p-2">
                    {/* on Enter and on blur, not on input: Chromium sends input for each part of the date */}
                    <Input
                        key={date}
                        type="date"
                        aria-label="Date of the shade"
                        defaultValue={date}
                        className="h-7 w-auto touch:h-11"
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                commitDate(event.currentTarget.value);
                                setOpen(false);
                            }
                        }}
                        onBlur={(event) => commitDate(event.currentTarget.value)}
                    />
                </PopoverContent>
            </Popover>
            <input
                type="range"
                className="shade-slider"
                aria-label="Time of the shade"
                aria-valuetext={time}
                min={from}
                max={to}
                step={STEP}
                value={minutes}
                style={{ '--shade-track': trackGradient(parts, from, to) } as CSSProperties}
                onChange={(event) => setShade({ ...shade, minutes: Number(event.currentTarget.value) })}
            />
            <output className="text-right font-semibold text-sm tabular-nums" data-testid="shade-time">
                {time}
            </output>
        </div>
    );
}
