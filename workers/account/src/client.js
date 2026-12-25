// The key of a client for the limits. A client with IPv6 usually has a whole /64 network, so the key is the network:
// with full addresses one computer would have 2^64 of them. Better Auth does the same for its own limits.
export function clientKey(ip) {
    if (!ip.includes(':')) {
        return ip;
    }
    const [head, tail] = ip.split('::').map((part) => part.split(':').filter(Boolean));
    const zeros = tail ? Array(Math.max(0, 8 - head.length - tail.length)).fill('0') : [];
    const groups = [...head, ...zeros, ...(tail ?? [])];
    return groups
        .slice(0, 4)
        .map((group) => Number.parseInt(group, 16).toString(16))
        .join(':');
}
