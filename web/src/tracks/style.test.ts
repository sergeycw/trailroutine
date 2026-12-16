import { expect, test } from 'vitest';
import type { Track } from './model';
import { TRACK_ENDS, trackSources } from './style';

const P = (lat: number, lng: number) => ({ lat, lng });
const A = P(41.69, 44.78);
const B = P(41.7, 44.79);
const C = P(41.71, 44.8);
const D = P(41.72, 44.81);

function track(id: string, segments: Track['segments'], fields: Partial<Track> = {}): Track {
    return { id, name: id, segments, points: [], color: 0, visible: true, ...fields };
}

function ends(tracks: Track[], edited: string | null = null) {
    const { sources } = trackSources(tracks, edited === null ? null : { trackId: edited, segment: 0 });
    const { data } = sources[TRACK_ENDS] as { data: GeoJSON.FeatureCollection<GeoJSON.Point> };
    return data.features.map(({ properties, geometry }) => ({
        ...properties,
        at: P(geometry.coordinates[1], geometry.coordinates[0]),
    }));
}

test('Track with several segments', () => {
    // a segment of one point is not a line
    expect(ends([track('a', [[D], [A, B], [C, D]])])).toEqual([
        { id: 'a', role: 'start', at: A },
        { id: 'a', role: 'finish', at: D },
    ]);
});

test('Loop', () => {
    expect(ends([track('a', [[A, B, C, A]])])).toEqual([
        { id: 'a', role: 'start', loop: true, at: A },
        { id: 'a', role: 'finish', loop: true, at: A },
    ]);
});

test('a hidden track, a track in editing and a track without a line have no markers', () => {
    const tracks = [track('hidden', [[A, B]], { visible: false }), track('edited', [[A, B]]), track('points', [])];
    expect(ends(tracks, 'edited')).toEqual([]);
});
