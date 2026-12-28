import type { LatLng } from '@/tracks/model';
import { type ElevationSource, fetchElevations } from './api';
import { type Elevation, type ProfileSamples, sampleSegments } from './profile';

export interface Sampled {
    samples: ProfileSamples;
    values: readonly Elevation[];
}

type Lines = readonly (readonly LatLng[])[];

// Elevations of whole tracks by the array of segments (the store gives a new array on each geometry edit). The page of
// a route opens the profile and draws the card for messengers at the same time, and the save in the account asks for
// the ascent: all of them take one request. The outer key is the fetch of the App: two Apps of the tests do not share
// the answers.
const kept = new WeakMap<ElevationSource['fetch'], WeakMap<Lines, Promise<Sampled>>>();

export function sampledElevations(
    lines: Lines,
    source: ElevationSource,
    samples: ProfileSamples = sampleSegments(lines),
): Promise<Sampled> {
    const byLines = kept.get(source.fetch) ?? new WeakMap<Lines, Promise<Sampled>>();
    kept.set(source.fetch, byLines);
    const ready = byLines.get(lines);
    if (ready) {
        return ready;
    }
    const loading = fetchElevations(samples.points, source).then((values) => ({ samples, values }));
    byLines.set(lines, loading);
    // a failed request is not kept: the next one asks again
    loading.catch(() => {
        if (byLines.get(lines) === loading) {
            byLines.delete(lines);
        }
    });
    return loading;
}
