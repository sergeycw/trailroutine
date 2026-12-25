import {isEmailAddress} from './src/address.js';

// The statements that open a closed account again. The address comes from a letter of a stranger, and an address can hold
// an apostrophe, so it is checked and escaped here. The sessions go too: a sign-in during the closing could leave one.
export function reopenSql(email) {
    if (!isEmailAddress(email)) {
        throw new Error('this is not an email address');
    }
    const closed = `"email" = '${email.toLowerCase().replaceAll("'", "''")}' and "closedAt" is not null`;
    return [
        `delete from "session" where "userId" in (select "id" from "user" where ${closed});`,
        `update "user" set "closedAt" = null where ${closed} returning "id" as "opened";`,
    ].join('\n');
}
