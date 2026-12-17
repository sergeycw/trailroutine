// Joins the ways of OpenStreetMap into whole trails. A mapper cuts a trail into ways at each bridge, crossing or change
// of surface, so the length of one way says nothing: the main trails are the long ones after the join.

// Two ways that meet at a sharper angle than this are a turn to another trail (the cosine between the directions away
// from the node: -1 is straight on)
const MAX_TURN = 0;
// At a fork, two ways of hiking routes go together before a straighter pair
const ROUTE_BONUS = 0.5;

// End number: way * 2 for the start of the way, way * 2 + 1 for its finish
const NONE = -1;

export function makeStrokes(count) {
    return {count, next: new Int32Array(count * 2).fill(NONE)};
}

// ends: all ends of ways at one node, {end, dx, dy, route}; (dx, dy) is the unit vector along the way from the node
export function joinNode({next}, ends) {
    if (ends.length < 2) {
        return;
    }
    const pairs = [];
    for (let i = 0; i < ends.length; i++) {
        for (let j = 0; j < i; j++) {
            const [a, b] = [ends[i], ends[j]];
            if (a.end >> 1 === b.end >> 1) {
                continue;
            }
            const cos = a.dx * b.dx + a.dy * b.dy;
            // only two ways at the node: the trail goes on, also in a hairpin
            if (ends.length > 2 && cos > MAX_TURN) {
                continue;
            }
            pairs.push({a: a.end, b: b.end, cost: cos - (a.route && b.route ? ROUTE_BONUS : 0)});
        }
    }
    pairs.sort((p, q) => p.cost - q.cost);
    for (const {a, b} of pairs) {
        if (next[a] === NONE && next[b] === NONE) {
            next[a] = b;
            next[b] = a;
        }
    }
}

// km: the length of each way; isTrail: 1 for a trail, 0 for a track. Gives for each way the length of its whole stroke
// and the part of trails in it
export function strokeLengths({count, next}, km, isTrail) {
    const total = new Float32Array(count);
    const share = new Float32Array(count);
    const seen = new Uint8Array(count);
    const chain = [];
    for (let way = 0; way < count; way++) {
        if (seen[way]) {
            continue;
        }
        chain.length = 0;
        chain.push(way);
        seen[way] = 1;
        // to both sides of the way; a ring stops at a way that it has already
        for (const start of [way * 2, way * 2 + 1]) {
            for (let end = next[start]; end !== NONE && !seen[end >> 1]; end = next[end ^ 1]) {
                seen[end >> 1] = 1;
                chain.push(end >> 1);
            }
        }
        let sum = 0;
        let trails = 0;
        for (const i of chain) {
            sum += km[i];
            trails += isTrail[i] ? km[i] : 0;
        }
        for (const i of chain) {
            total[i] = sum;
            share[i] = sum ? trails / sum : 0;
        }
    }
    return {total, share};
}
