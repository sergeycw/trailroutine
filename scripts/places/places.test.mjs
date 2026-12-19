import assert from 'node:assert/strict';
import {randomBytes, randomInt} from 'node:crypto';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, test} from 'node:test';
import {DuckDBInstance} from '@duckdb/node-api';
import {PbfReader} from 'pbf';
import {PMTiles} from 'pmtiles';
import {archive} from './archive.mjs';
import {loadLayercake} from './layercake.mjs';
import {checkCount, KINDS, names} from './osm.mjs';
import {loadOverpass, overpassQuery, parseOverpass} from './overpass.mjs';
import {buildTiles, LAYER} from './tiles.mjs';

const place = (lng, lat, properties = {}) => ({
    type: 'Feature',
    geometry: {type: 'Point', coordinates: [lng, lat]},
    properties,
});

// the features of a tile: only the fields that the tests read (the schema is vector_tile.proto, version 2)
function decode(bytes) {
    const features = [];
    const readLayer = (tag, layer, pbf) => {
        if (tag === 1) layer.name = pbf.readString();
        if (tag === 2) layer.features.push(pbf.readMessage((t, f, p) => t === 2 && p.readPackedVarint(f.tags), {tags: []}));
        if (tag === 3) layer.keys.push(pbf.readString());
        if (tag === 4) {
            layer.values.push(
                pbf.readMessage(
                    (t, v, p) => {
                        if (t === 1) v.value = p.readString();
                        if (t === 5 || t === 4) v.value = p.readVarint();
                        if (t === 3) v.value = p.readDouble();
                    },
                    {},
                ).value,
            );
        }
    };
    new PbfReader(bytes).readFields((tag, _, pbf) => {
        if (tag !== 3) return;
        const layer = pbf.readMessage(readLayer, {name: '', features: [], keys: [], values: []});
        assert.equal(layer.name, LAYER);
        for (const {tags} of layer.features) {
            const entry = {};
            for (let i = 0; i < tags.length; i += 2) entry[layer.keys[tags[i]]] = layer.values[tags[i + 1]];
            features.push(entry);
        }
    }, null);
    return features;
}

describe('OpenStreetMap', () => {
    test('a name that is not in Latin script has no Latin copy', () => {
        assert.deepEqual(names('Приют 11', '', ''), {name: 'Приют 11'});
        assert.deepEqual(names('Приют 11', '', 'Priyut 11'), {name: 'Приют 11', 'name:latin': 'Priyut 11'});
    });

    test('too few places stop the build', () => {
        const kind = {id: 'hut', min: 2};
        assert.equal(checkCount(kind, [place(1, 1), place(2, 2)]).length, 2);
        assert.throws(() => checkCount({...kind, min: 3}, [place(1, 1), place(2, 2)]), /hut: 2 places, expected at least 3/u);
    });
});

describe('Layercake', () => {
    test('Names of a place', async (t) => {
        const directory = mkdtempSync(join(tmpdir(), 'places-'));
        t.after(() => rmSync(directory, {recursive: true, force: true}));
        const file = join(directory, 'pois.parquet');
        const db = await (await DuckDBInstance.create()).connect();
        await db.run(`INSTALL spatial; LOAD spatial;
            COPY (SELECT * FROM (VALUES
                ('node', 1, 'alpine_hut', NULL, ['ბეთლემი'], MAP {'en': ['Bethlemi Hut']}, ST_Point(44.5, 42.6)),
                ('way', 2, 'camp_site', NULL, NULL, MAP {}, ST_GeomFromText('POLYGON((0 0, 2 0, 2 2, 0 2, 0 0))')),
                ('node', 3, NULL, 'drinking_water', ['Cold Spring'], MAP {}, ST_Point(5, 6)),
                ('node', 4, 'hotel', NULL, ['Hotel'], MAP {}, ST_Point(7, 8))
            ) AS pois(type, id, tourism, amenity, name, names, geometry)) TO '${file}' (FORMAT parquet)`);
        db.closeSync();
        const kinds = KINDS.filter((kind) => kind.from === 'layercake');
        const places = await loadLayercake(kinds, file);
        assert.deepEqual(places.get('hut'), [place(44.5, 42.6, {name: 'ბეთლემი', 'name:latin': 'Bethlemi Hut'})]);
        assert.deepEqual(places.get('campsite'), [place(1, 1)]);
        assert.deepEqual(places.get('water'), [place(5, 6, {name: 'Cold Spring', 'name:latin': 'Cold Spring'})]);
        assert.deepEqual(places.get('viewpoint'), []);
    });
});

describe('Overpass', () => {
    const shelter = KINDS.find((kind) => kind.id === 'shelter');

    test('the query asks for the shelter types', () => {
        assert.match(overpassQuery(shelter), /nwr\["shelter_type"~"\^\(basic_hut\|lean_to\|weather_shelter\|rock_shelter\)\$"\]/u);
    });

    test('a busy instance: the next instance answers', async (t) => {
        t.mock.method(console, 'log', () => {});
        const asked = [];
        const fetch = async (url) => {
            asked.push(new URL(url).host);
            if (asked.length < 3) {
                return new Response('', {status: 502});
            }
            return Response.json({elements: [{type: 'node', lat: 1, lon: 2, tags: {}}]});
        };
        const endpoints = ['https://a.test/api/interpreter', 'https://b.test/api/interpreter'];
        assert.deepEqual(await loadOverpass(shelter, {fetch, endpoints, pause: 0}), [place(2, 1)]);
        assert.deepEqual(asked, ['a.test', 'a.test', 'b.test']);
        const busy = async () => new Response('', {status: 504});
        await assert.rejects(loadOverpass(shelter, {fetch: busy, endpoints, pause: 0}), /no instance answered/u);
    });

    test('nodes and the centres of ways become places', () => {
        const answer = {
            elements: [
                {type: 'node', lat: 42.6, lon: 44.5, tags: {name: 'Приют', int_name: 'Priyut'}},
                {type: 'way', center: {lat: 2, lon: -1}, tags: {name: 'Lean-to'}},
                {type: 'relation', tags: {}},
            ],
        };
        assert.deepEqual(parseOverpass(answer), [
            place(44.5, 42.6, {name: 'Приют', 'name:latin': 'Priyut'}),
            place(-1, 2, {name: 'Lean-to', 'name:latin': 'Lean-to'}),
        ]);
    });
});

describe('tiles', () => {
    const huts = [place(44.5, 42.6, {name: 'A'}), place(44.51, 42.61, {name: 'B'}), place(44.9, 42.6, {name: 'C'})];
    const tiles = buildTiles([
        {id: 'hut', minzoom: 4, places: huts},
        {id: 'water', minzoom: 9, places: [place(44.5, 42.6)]},
    ]);
    const at = (zoom) => [...tiles].filter(([key]) => key.startsWith(`${zoom}/`)).flatMap(([, bytes]) => decode(bytes));

    test('near places of one kind are one group with their number', () => {
        assert.deepEqual(at(4), [{kind: 'hut', n: 3, z: 7}]);
    });

    test('a group splits at its zoom', () => {
        assert.equal(at(6).length, 1);
        assert.equal(at(7).length, 2);
    });

    test('kinds do not mix, and water starts later', () => {
        assert.equal(at(8).some(({kind}) => kind === 'water'), false);
        assert.deepEqual(at(9).map(({kind}) => kind).sort(), ['hut', 'hut', 'water']);
    });

    test('names come with the near zooms', () => {
        assert.deepEqual(at(13).map(({name}) => name).filter(Boolean).sort(), ['A', 'B', 'C']);
        assert.equal(at(9).some(({name}) => name), false);
    });

    test('from far, only the places to sleep', () => {
        const far = KINDS.filter(({minzoom}) => minzoom < 9).map(({id}) => id);
        assert.deepEqual(far, ['hut', 'campsite']);
    });
});

describe('archive', () => {
    const read = (file) =>
        new PMTiles({
            getKey: () => 'test',
            getBytes: async (offset, length) => ({data: new Uint8Array(file.subarray(offset, offset + length)).buffer}),
        });

    test('a PMTiles reader gets each tile', async () => {
        // random bytes do not compress, and neither do their lengths: the directory is too big for the root, and the
        // archive has leaf directories
        const tiles = new Map();
        for (let x = 0; x < 150; x++) {
            for (let y = 0; y < 150; y++) {
                tiles.set(`9/${x * 3}/${y * 3}`, randomBytes(1 + randomInt(200)));
            }
        }
        const file = read(archive(tiles, {minzoom: 4, maxzoom: 13, metadata: {name: 'test'}}));
        const header = await file.getHeader();
        assert.equal(header.minZoom, 4);
        assert.equal(header.maxZoom, 13);
        assert.ok(header.leafDirectoryLength > 0);
        assert.deepEqual(await file.getMetadata(), {name: 'test'});
        for (const key of ['9/0/0', '9/447/447', '9/300/123']) {
            const tile = await file.getZxy(...key.split('/').map(Number));
            assert.deepEqual(Buffer.from(tile.data), tiles.get(key));
        }
        assert.equal(await file.getZxy(9, 1, 1), undefined);
    });
});
