// Test names are the scenarios of the spec trails-data.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DuckDBInstance} from '@duckdb/node-api';
import {PbfWriter} from 'pbf';
import {routeWays} from './routes.mjs';
import {joinNode, makeStrokes, strokeLengths} from './strokes.mjs';
import {firstZoomSql} from './ways.mjs';

// the direction of a way away from the node, in degrees from the east
const at = (end, degrees, route = false) => ({
    end,
    route,
    dx: Math.cos((degrees * Math.PI) / 180),
    dy: Math.sin((degrees * Math.PI) / 180),
});
const [A, B, C] = [0, 1, 2];
const start = (way) => way * 2;
const finish = (way) => way * 2 + 1;

function measure(nodes, km, isTrail = km.map(() => 1)) {
    const strokes = makeStrokes(km.length);
    for (const node of nodes) {
        joinNode(strokes, node);
    }
    const {total, share} = strokeLengths(strokes, km, isTrail);
    return {total: [...total], share: [...share]};
}

test('A trail cut into ways', () => {
    const nodes = [
        [at(finish(A), 180), at(start(B), 0)],
        [at(finish(B), 180), at(finish(C), 60)],
    ];
    assert.deepEqual(measure(nodes, [1, 2, 4]).total, [7, 7, 7]);
});

test('A fork', () => {
    const node = [at(finish(A), 180), at(start(B), 10), at(start(C), 80)];
    assert.deepEqual(measure([node], [1, 2, 4]).total, [3, 3, 4]);
});

test('A marked route at a fork', () => {
    const node = [at(finish(A), 180, true), at(start(B), 0), at(start(C), 30, true)];
    assert.deepEqual(measure([node], [1, 2, 4]).total, [5, 2, 5]);
});

test('A track between two trails', () => {
    const nodes = [
        [at(finish(A), 180), at(start(B), 0)],
        [at(finish(B), 180), at(start(C), 0)],
    ];
    const {total, share} = measure(nodes, [2, 1, 1], [1, 0, 1]);
    assert.deepEqual(total, [4, 4, 4]);
    assert.deepEqual(share, [0.75, 0.75, 0.75]);
});

test('a ring of ways ends', () => {
    const nodes = [
        [at(finish(A), 180), at(start(B), 0)],
        [at(finish(B), 180), at(start(A), 0)],
    ];
    assert.deepEqual(measure(nodes, [1, 2]).total, [3, 3]);
});

test('Longer trails from far', async () => {
    const db = await (await DuckDBInstance.create()).connect();
    const zoom = async (km, route, latitude) => {
        const result = await db.runAndReadAll(`SELECT ${firstZoomSql(km, route, latitude)}`);
        return result.getRows()[0][0];
    };
    // 55 px on the equator are 16.8 km at zoom 8 and 0.53 km at zoom 13
    assert.equal(await zoom(17, false, 0), 8);
    assert.equal(await zoom(16, false, 0), 9);
    assert.equal(await zoom(0.54, false, 0), 13);
    assert.equal(await zoom(0.5, false, 0), 14);
    // the same trail is longer on the screen in the north, and a marked route starts earlier
    assert.equal(await zoom(9, false, 60), 8);
    assert.equal(await zoom(6, true, 0), 8);
    db.closeSync();
});

test('Ways of hiking routes', () => {
    const strings = ['', 'type', 'route', 'hiking', 'bus', 'foot', 'multipolygon'];
    // members: [way or node, number]; the numbers are deltas in the file
    const relation = (tags, members) => (_, pbf) => {
        let before = 0;
        pbf.writePackedVarint(2, tags.map(([key]) => strings.indexOf(key)));
        pbf.writePackedVarint(3, tags.map(([, value]) => strings.indexOf(value)));
        pbf.writePackedSVarint(
            9,
            members.map(([, id]) => {
                const delta = id - before;
                before = id;
                return delta;
            }),
        );
        pbf.writePackedVarint(10, members.map(([type]) => (type === 'way' ? 1 : 0)));
    };
    const route = (kind) => [
        ['type', 'route'],
        ['route', kind],
    ];
    const pbf = new PbfWriter();
    pbf.writeMessage(1, (_, table) => {
        for (const text of strings) {
            table.writeBytesField(1, Buffer.from(text));
        }
    });
    pbf.writeMessage(2, (_, group) => {
        group.writeMessage(4, relation(route('hiking'), [['way', 900], ['node', 5], ['way', 30]]));
        group.writeMessage(4, relation(route('bus'), [['way', 77]]));
        group.writeMessage(4, relation([['type', 'multipolygon']], [['way', 78]]));
        group.writeMessage(4, relation(route('foot'), [['way', 12_345_678_901]]));
    });
    assert.deepEqual(routeWays(pbf.finish()), [900, 30, 12_345_678_901]);
});
