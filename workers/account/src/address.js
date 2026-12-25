// RFC 5321: an address is at most 254 characters.
const MAX_LENGTH = 254;
// Only ASCII, and no `i` flag: some Unicode letters become ASCII ones in lower case (the Kelvin sign becomes k), and one
// address would turn into the address of another person.
const PATTERN =
    /^[\w.!#$%&'*+/=?^`{|}~-]+@[A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?(?:\.[A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?)+$/u;

export function isEmailAddress(value) {
    return typeof value === 'string' && value.length <= MAX_LENGTH && PATTERN.test(value);
}
