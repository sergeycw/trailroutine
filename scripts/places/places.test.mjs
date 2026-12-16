import assert from 'node:assert/strict';
import {randomBytes, randomInt} from 'node:crypto';
import {describe, test} from 'node:test';
import {PbfReader} from 'pbf';
import {PMTiles} from 'pmtiles';
import {archive} from './archive.mjs';
import {KINDS, loadPlaces, names, parse, query} from './osm.mjs';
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
    test('rows of the answer become places with names', () => {
        const tsv = [
            '?o\t?point\t?name\t?en\t?int',
            '<https://www.openstreetmap.org/node/1>\t"POINT(44.5 42.6)"^^geo:wktLiteral\t"ბეთლემი"\t"Bethlemi Hut"\t',
            '<https://www.openstreetmap.org/way/2>\tPOINT(-1 2)\t"The \\"Old\\" hut"@en\t\t',
            '<https://www.openstreetmap.org/node/3>\tPOINT(5 6)\t\t\t',
            // the second value of a tag: the same object again
            '<https://www.openstreetmap.org/node/3>\tPOINT(5 6)\t"Other"\t\t',
            '<https://www.openstreetmap.org/node/4>\t\t\t\t',
            '',
        ].join('\n');
        assert.deepEqual(
            [...parse(tsv).values()],
            [
                place(44.5, 42.6, {name: 'ბეთლემი', 'name:latin': 'Bethlemi Hut'}),
                place(-1, 2, {name: 'The "Old" hut', 'name:latin': 'The "Old" hut'}),
                place(5, 6),
            ],
        );
    });

    test('a name that is not in Latin script has no Latin copy', () => {
        assert.deepEqual(names('Приют 11', '', ''), {name: 'Приют 11'});
        assert.deepEqual(names('Приют 11', '', 'Priyut 11'), {name: 'Приют 11', 'name:latin': 'Priyut 11'});
    });

    test('the query asks for one tag', () => {
        assert.match(query('tourism', 'alpine_hut'), /osmkey:tourism "alpine_hut"/u);
    });

    test('too few places stop the build', async () => {
        const kind = {id: 'hut', tags: {tourism: ['alpine_hut', 'wilderness_hut']}, min: 2};
        const one = async (_, value) => new Map([[value, place(1, 1)]]);
        assert.equal((await loadPlaces(kind, one)).length, 2);
        await assert.rejects(loadPlaces({...kind, min: 3}, one), /hut: 2 places, expected at least 3/u);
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
