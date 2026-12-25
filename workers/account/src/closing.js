// A closed account keeps its row, its sign-in methods and its routes, but nobody can use it (requirement «Closing an
// account», spec sign-in). Only the owner of the service opens it again: reopen.js.

export async function isClosed(db, userId) {
    return (await db.prepare('select "closedAt" from "user" where "id" = ?').bind(userId).first('closedAt')) !== null;
}

function sessionsOf(db, userId) {
    return db.prepare('delete from "session" where "userId" = ?').bind(userId);
}

export async function endSessions(db, userId) {
    await sessionsOf(db, userId).run();
}

// Both statements go in one transaction. A sign-in that runs at the same moment can still add a session after it, so
// every reader of a session looks at closedAt too.
export async function closeAccount(db, userId) {
    await db.batch([
        db
            .prepare('update "user" set "closedAt" = ? where "id" = ? and "closedAt" is null')
            .bind(new Date().toISOString(), userId),
        sessionsOf(db, userId),
    ]);
}
