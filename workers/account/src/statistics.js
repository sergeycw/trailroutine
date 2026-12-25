// What the service counts about accounts (requirement «Account statistics», spec sign-in): the country at sign-up and the
// day of the last visit. The number of routes and their dates come from the table of routes.

// Two letters from Cloudflare. XX is an unknown country and T1 is Tor: both say nothing about the person.
export function countryOf(request) {
    const country = request.cf?.country;
    return typeof country === 'string' && /^[A-Z]{2}$/u.test(country) && country !== 'XX' ? country : null;
}

export function today() {
    return new Date().toISOString().slice(0, 10);
}

// At most one write a day. A failure must not stop the person, so it only goes to the log.
export async function recordVisit(db, userId, lastVisitOn = null) {
    const day = today();
    if (lastVisitOn === day) {
        return;
    }
    try {
        await db
            .prepare(
                `update "user" set "lastVisitOn" = ?2
                where "id" = ?1 and "closedAt" is null and ("lastVisitOn" is null or "lastVisitOn" < ?2)`,
            )
            .bind(userId, day)
            .run();
    } catch {
        console.error('statistics: the visit is not recorded');
    }
}
