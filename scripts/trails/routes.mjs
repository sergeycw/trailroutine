// The ways of the marked hiking routes. A route is a relation, and no open extract has the hiking relations of the world.
// In the planet file the relations are at the end, after all nodes and ways (the file is sorted), so only its last
// gigabyte of 96 is read, by Range from the open bucket of AWS.
// Format: https://wiki.openstreetmap.org/wiki/PBF_Format

import {promisify} from 'node:util';
import {inflate} from 'node:zlib';
import {PbfReader} from 'pbf';

const BUCKET = 'https://osm-planet-eu-central-1.s3.dualstack.eu-central-1.amazonaws.com/';
const CHUNK = 64 * 2 ** 20;
// a blob is at most 32 MB, its header 64 KB
const MAX_BLOB = 33 * 2 ** 20;
const FIRST_BLOB = Buffer.from('\x0a\x07OSMData', 'latin1');
const ROUTES = new Set(['hiking', 'foot']);
const unzip = promisify(inflate);

async function latestPlanet() {
    const year = new Date().getUTCFullYear();
    for (const y of [year, year - 1]) {
        const response = await fetch(`${BUCKET}?list-type=2&prefix=planet/pbf/${y}/&max-keys=1000`);
        const files = [...(await response.text()).matchAll(/<Key>([^<]+\.osm\.pbf)<\/Key>.*?<Size>(\d+)</gsu)];
        if (files.length) {
            const [, key, size] = files.at(-1);
            return {url: BUCKET + key, size: Number(size)};
        }
    }
    throw new Error('no planet file in the bucket');
}

async function read(url, from, to) {
    for (let attempt = 1; ; attempt++) {
        try {
            const response = await fetch(url, {headers: {Range: `bytes=${from}-${to - 1}`}});
            if (response.status !== 206) {
                throw new Error(`planet file: status ${response.status}`);
            }
            return Buffer.from(await response.arrayBuffer());
        } catch (error) {
            if (attempt === 5) {
                throw error;
            }
        }
    }
}

// The blob that starts at the offset: its data and the offset after it, null when the bytes end before it
function blobAt(bytes, at) {
    if (at + 4 > bytes.length) {
        return null;
    }
    const start = at + 4 + bytes.readUInt32BE(at);
    if (start > bytes.length) {
        return null;
    }
    const size = new PbfReader(bytes.subarray(at + 4, start)).readFields((tag, header, pbf) => {
        if (tag === 3) {
            header.size = pbf.readVarint();
        }
    }, {size: 0}).size;
    return start + size > bytes.length ? null : {data: bytes.subarray(start, start + size), next: start + size};
}

async function unpack(data) {
    const blob = new PbfReader(data).readFields((tag, result, pbf) => {
        if (tag === 1) {
            result.raw = pbf.readBytes();
        } else if (tag === 3) {
            result.zlib = pbf.readBytes();
        }
    }, {});
    if (!blob.raw && !blob.zlib) {
        throw new Error('planet file: unknown compression');
    }
    return blob.raw ?? unzip(blob.zlib);
}

// field numbers of PrimitiveGroup: 1 and 2 are nodes, 3 ways, 4 relations
function firstKind(block) {
    let kind = 0;
    new PbfReader(block).readFields((tag, _, pbf) => {
        if (tag === 2 && !kind) {
            pbf.readMessage((group) => {
                kind ||= group;
            }, null);
        }
    }, null);
    return kind;
}

// The offset of some blob with relations, with at most one chunk of them before it
async function relationsStart({url, size}) {
    let [low, high] = [0, size];
    while (high - low > CHUNK) {
        const middle = Math.floor((low + high) / 2);
        const bytes = await read(url, middle, Math.min(size, middle + 2 * MAX_BLOB));
        const header = bytes.indexOf(FIRST_BLOB);
        const blob = header < 4 ? null : blobAt(bytes, header - 4);
        if (!blob) {
            high = middle;
            continue;
        }
        if (firstKind(await unpack(blob.data)) === 4) {
            high = middle;
        } else {
            low = middle + header - 4;
        }
    }
    return low;
}

// The numbers of the ways in the hiking routes of one block
export function routeWays(block) {
    const strings = [];
    const relations = [];
    new PbfReader(block).readFields((tag, _, pbf) => {
        if (tag === 1) {
            pbf.readMessage((field, __, table) => {
                if (field === 1) {
                    strings.push(Buffer.from(table.readBytes()).toString('utf8'));
                }
            }, null);
        } else if (tag === 2) {
            pbf.readMessage((kind, __, group) => {
                if (kind === 4) {
                    relations.push(group.readMessage(readRelation, {keys: [], values: [], members: [], types: []}));
                }
            }, null);
        }
    }, null);
    return relations
        .filter(({keys, values}) => {
            const tag = (name) => strings[values[keys.findIndex((key) => strings[key] === name)]];
            return tag('type') === 'route' && ROUTES.has(tag('route'));
        })
        .flatMap(({members, types}) => {
            let id = 0;
            // the file has the difference with the number before
            return members.map((delta, i) => {
                id += delta;
                return {id, type: types[i]};
            });
        })
        .filter(({type}) => type === 1)
        .map(({id}) => id);
}

function readRelation(tag, relation, pbf) {
    if (tag === 2) {
        pbf.readPackedVarint(relation.keys);
    } else if (tag === 3) {
        pbf.readPackedVarint(relation.values);
    } else if (tag === 9) {
        pbf.readPackedSVarint(relation.members);
    } else if (tag === 10) {
        pbf.readPackedVarint(relation.types);
    }
}

export async function loadRouteWays() {
    const planet = await latestPlanet();
    let offset = await relationsStart(planet);
    console.log(`${planet.url}: relations are in the last ${((planet.size - offset) / 1e9).toFixed(2)} GB`);
    const ways = new Set();
    let rest = Buffer.alloc(0);
    let synced = false;
    while (offset < planet.size) {
        const end = Math.min(planet.size, offset + CHUNK);
        let bytes = Buffer.concat([rest, await read(planet.url, offset, end)]);
        offset = end;
        if (!synced) {
            bytes = bytes.subarray(bytes.indexOf(FIRST_BLOB) - 4);
            synced = true;
        }
        const blobs = [];
        let at = 0;
        for (let blob = blobAt(bytes, at); blob; blob = blobAt(bytes, at)) {
            blobs.push(blob.data);
            at = blob.next;
        }
        rest = Buffer.from(bytes.subarray(at));
        for (const block of await Promise.all(blobs.map(unpack))) {
            for (const id of routeWays(block)) {
                ways.add(id);
            }
        }
    }
    if (rest.length) {
        throw new Error('planet file: the last blob is cut');
    }
    return ways;
}
