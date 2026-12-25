// HMAC-SHA-256 with the secret of the service, in hex. A plain hash of a six-digit code or of an email address can be
// found by trying all variants; without the secret this one cannot. The purpose keeps the hashes of different things
// apart.
export async function keyedHash(secret, purpose, value) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, [
        'sign',
    ]);
    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`${purpose}:${value}`));
    return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
