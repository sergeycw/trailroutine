import { describe, expect, test } from 'vitest';
import type { Track } from '@/tracks/model';
import { pendingLegs } from './pending-legs';

// Spec route-editing, «Пунктир на ожидающем отрезке»: which legs get the running dots

const P = (lat: number, lng: number) => ({ lat, lng });
const A = P(41.69, 44.78);
const M = P(41.695, 44.785);
const B = P(41.7, 44.79);
const C = P(41.71, 44.8);

function track(fields: Partial<Track>): Track {
    return { id: 'track-1', name: 'Walk', segments: [], points: [], color: 0, visible: true, ...fields };
}

describe('Пунктир на ожидающем отрезке', () => {
    test('Ожидание маршрута: отрезок между опорными точками', () => {
        const legs = pendingLegs([
            track({
                segments: [[A, M, B, C]],
                routes: [
                    {
                        waypoints: [0, 2, 3],
                        legs: [
                            { state: 'routed', activity: 'hiking' },
                            { state: 'pending', activity: 'hiking' },
                        ],
                    },
                ],
            }),
        ]);
        expect(legs).toEqual([{ key: 'track-1:0:1', from: B, to: C, color: '#2563eb' }]);
    });

    test('прямые, проложенные и непроложенные отрезки без пунктира', () => {
        const routes = [
            {
                waypoints: [0, 1, 2],
                legs: [{ state: 'straight' as const }, { state: 'failed' as const, activity: 'hiking' }],
            },
        ];
        expect(pendingLegs([track({ segments: [[A, B, C]], routes }), track({ segments: [[A, B]] })])).toEqual([]);
    });

    test('скрытый трек без пунктира', () => {
        const routes = [{ waypoints: [0, 1], legs: [{ state: 'pending' as const, activity: 'hiking' }] }];
        expect(pendingLegs([track({ segments: [[A, B]], routes, visible: false })])).toEqual([]);
    });
});
