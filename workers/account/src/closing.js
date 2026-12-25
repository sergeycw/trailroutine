// A closed account keeps its row, its sign-in methods and its routes, but nobody can use it (requirement «Closing an
// account», spec sign-in). Only the owner of the service opens it again, by hand: the command is in the design of the
// change add-account-routes.

export async function isClosed(db, userId) {
    return (await db.prepare('select "closedAt" from "user" where "id" = ?').bind(userId).first('closedAt')) !== null;
}

// Both statements go in one transaction. A sign-in that runs at the same moment can still add a session after it, so
// every reader of a session looks at closedAt too.
export async function closeAccount(db, userId) {
    await db.batch([
        db
            .prepare('update "user" set "closedAt" = ? where "id" = ? and "closedAt" is null')
            .bind(new Date().toISOString(), userId),
        db.prepare('delete from "session" where "userId" = ?').bind(userId),
    ]);
}
