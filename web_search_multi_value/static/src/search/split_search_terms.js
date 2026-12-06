/** @odoo-module **/

/*
 * A term is either a double quoted text, which keeps its commas, or anything up
 * to the next comma. Quotes only count when they wrap the whole term, so values
 * such as `12" pipe` are left untouched.
 */
const TERM_REGEX = /\s*(?:"([^"]*)"\s*(?=,|$)|([^,]*))(,|$)/y;

/**
 * Split a comma separated query into the list of values to search. Blank and
 * repeated (case insensitive) values are dropped.
 *
 * @param {string} query
 * @returns {string[]}
 */
export function splitSearchTerms(query) {
    const regex = new RegExp(TERM_REGEX);
    const terms = new Map();
    let separator;
    do {
        const [, quoted, plain, end] = regex.exec(query);
        const term = (quoted ?? plain).trim();
        const key = term.toLowerCase();
        if (term && !terms.has(key)) {
            terms.set(key, term);
        }
        separator = end;
    } while (separator);
    return [...terms.values()];
}
