// One file with all tiles: PMTiles version 3 (https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md). The
// browser reads it in parts by Range, as the engine reads the BRouter tiles. The npm package pmtiles only reads.

import {gzipSync} from 'node:zlib';
import {zxyToTileId} from 'pmtiles';

const HEADER_BYTES = 127;
// the header and the root directory must be in the first 16 KB: a reader asks for them with one request
const MAX_ROOT_BYTES = 16_384 - HEADER_BYTES;
const FIRST_LEAF_ENTRIES = 4096;
const GZIP = 2;
const MVT = 1;

function varints(values) {
    const bytes = [];
    for (let value of values) {
        while (value >= 128) {
            bytes.push((value % 128) | 128);
            value = Math.floor(value / 128);
        }
        bytes.push(value);
    }
    return Buffer.from(bytes);
}

// entry: {id, offset, length, run}; run 0 is a link to a leaf directory
function directory(entries) {
    const ids = entries.map(({id}, i) => id - (i ? entries[i - 1].id : 0));
    const offsets = entries.map(({offset}, i) => {
        const before = entries[i - 1];
        return before && offset === before.offset + before.length ? 0 : offset + 1;
    });
    const columns = [ids, entries.map(({run}) => run), entries.map(({length}) => length), offsets];
    return gzipSync(Buffer.concat([varints([entries.length]), ...columns.map(varints)]));
}

function directories(entries) {
    const root = directory(entries);
    if (root.length <= MAX_ROOT_BYTES) {
        return {root, leaves: Buffer.alloc(0)};
    }
    for (let size = FIRST_LEAF_ENTRIES; ; size *= 2) {
        const leaves = [];
        const links = [];
        let offset = 0;
        for (let i = 0; i < entries.length; i += size) {
            const leaf = directory(entries.slice(i, i + size));
            links.push({id: entries[i].id, offset, length: leaf.length, run: 0});
            leaves.push(leaf);
            offset += leaf.length;
        }
        const linkRoot = directory(links);
        if (linkRoot.length <= MAX_ROOT_BYTES) {
            return {root: linkRoot, leaves: Buffer.concat(leaves)};
        }
    }
}

// Map «z/x/y» → bytes of a tile
export function archive(tiles, {minzoom, maxzoom, metadata}) {
    const sorted = [...tiles]
        .map(([key, bytes]) => ({id: zxyToTileId(...key.split('/').map(Number)), bytes: gzipSync(bytes)}))
        .sort((a, b) => a.id - b.id);
    let end = 0;
    const entries = sorted.map(({id, bytes}) => {
        const entry = {id, offset: end, length: bytes.length, run: 1};
        end += bytes.length;
        return entry;
    });
    const {root, leaves} = directories(entries);
    const meta = gzipSync(JSON.stringify(metadata));
    const header = Buffer.alloc(HEADER_BYTES);
    header.write('PMTiles');
    header.writeUInt8(3, 7);
    let at = 8;
    let offset = HEADER_BYTES;
    for (const length of [root.length, meta.length, leaves.length, end]) {
        header.writeBigUInt64LE(BigInt(offset), at);
        header.writeBigUInt64LE(BigInt(length), at + 8);
        offset += length;
        at += 16;
    }
    for (const count of [entries.length, entries.length, entries.length]) {
        header.writeBigUInt64LE(BigInt(count), at);
        at += 8;
    }
    // clustered: the tiles are in the order of their ids
    header.set([1, GZIP, GZIP, MVT, minzoom, maxzoom], 96);
    header.writeInt32LE(-180e7, 102);
    header.writeInt32LE(-85e7, 106);
    header.writeInt32LE(180e7, 110);
    header.writeInt32LE(85e7, 114);
    return Buffer.concat([header, root, meta, leaves, ...sorted.map(({bytes}) => bytes)]);
}
