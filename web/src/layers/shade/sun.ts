// The position of the sun and the daylight of a place (design add-mountain-shade-layer). The formulas are the
// low-precision ones of the Astronomical Almanac: the error is about 0.01°, much less than the size of the sun (0.5°).

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
export const DAY_MINUTES = 1440;

// The altitude of the sun center at sunrise and at sunset: the radius of the sun and the refraction of the air
export const HORIZON = -0.833 * RAD;

export interface Sun {
    // radians above the horizon
    altitude: number;
    // radians from north, clockwise
    azimuth: number;
}

export function sunPosition(ms: number, lat: number, lng: number): Sun {
    // days from J2000.0 (2000-01-01 12:00 UTC)
    const days = ms / DAY_MS - 10_957.5;
    const anomaly = (357.529 + 0.98560028 * days) * RAD;
    const meanLongitude = 280.459 + 0.98564736 * days;
    const longitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
    const obliquity = 23.439 * RAD;
    const ascension = Math.atan2(Math.cos(obliquity) * Math.sin(longitude), Math.cos(longitude));
    const declination = Math.asin(Math.sin(obliquity) * Math.sin(longitude));
    const siderealHours = 18.697374558 + 24.06570982441908 * days;
    const hour = (siderealHours * 15 + lng) * RAD - ascension;
    const phi = lat * RAD;
    return {
        altitude: Math.asin(
            Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hour),
        ),
        azimuth: Math.atan2(-Math.sin(hour), Math.tan(declination) * Math.cos(phi) - Math.sin(phi) * Math.cos(hour)),
    };
}

// The daylight of one local day, minutes from its midnight. Usually one part [sunrise, sunset]. Polar day — the whole
// day, polar night — no parts; near the polar circle, the sun can set after midnight, then there are two parts.
export type Daylight = [from: number, to: number][];

// midnight: the moment of the local midnight. A day with a clock change is an hour longer or shorter: the parts after
// the change are then an hour off, and this is enough for the color and the ends of the slider.
export function daylight(midnight: number, lat: number, lng: number): Daylight {
    const parts: Daylight = [];
    for (let minute = 0; minute < DAY_MINUTES; minute++) {
        if (sunPosition(midnight + minute * 60_000, lat, lng).altitude < HORIZON) {
            continue;
        }
        const last = parts.at(-1);
        if (last && last[1] === minute) {
            last[1] = minute + 1;
        } else {
            parts.push([minute, minute + 1]);
        }
    }
    return parts;
}

// The slider: from an hour before sunrise to an hour after sunset. Without one sunrise and one sunset in the day (polar
// day, polar night), the whole day.
export function sliderRange(parts: Daylight): [from: number, to: number] {
    const whole: [number, number] = [0, DAY_MINUTES - 1];
    if (parts.length !== 1) {
        return whole;
    }
    const [[from, to]] = parts;
    return from === 0 || to === DAY_MINUTES ? whole : [Math.max(0, from - 60), Math.min(DAY_MINUTES - 1, to + 60)];
}

// The first time of the control: at night, the time moves into the daylight, otherwise the user sees only a dark map
export function intoDaylight(minutes: number, parts: Daylight): number {
    if (!parts.length || parts.some(([from, to]) => minutes >= from && minutes < to)) {
        return minutes;
    }
    const [sunrise] = parts[0];
    const [, sunset] = parts[parts.length - 1];
    // a short winter day in the north: not past the middle of the day
    const middle = Math.round((sunrise + sunset) / 2);
    return minutes < sunrise ? Math.min(sunrise + 60, middle) : Math.max(sunset - 60, middle);
}
