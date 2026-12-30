// The steps of a sign-in with Google in the log (design log-google-sign-in): a person said that the sign-in hung, and the
// service had no trace of it. The lines hold no data of the person and no value from the address of the request.

export function logGoogleStep(step, milliseconds) {
    console.log(`google sign-in: ${step}${milliseconds === undefined ? '' : `, ${milliseconds} ms`}`);
}

// The answer to the return from Google in words. The app gets the code of a failure in the address of the redirect.
export function returnResult(request, response) {
    if (response.status === 429) {
        return 'failed, too many requests';
    }
    const code = new URL(response.headers.get('Location')).searchParams.get('error');
    if (code === null) {
        return 'finished';
    }
    // The library passes on the code from the address of the request, and there anybody can write anything.
    if (new URL(request.url).searchParams.has('error')) {
        return code === 'access_denied' ? 'failed, access_denied' : 'failed, an error from Google';
    }
    return /^\w{1,60}$/u.test(code) ? `failed, ${code}` : 'failed, unknown';
}
