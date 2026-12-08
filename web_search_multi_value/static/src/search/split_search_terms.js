/** @odoo-module **/

/*
 * Separators between values: the comma, the semicolon and the line break or tab
 * that come from pasting spreadsheet cells. The "strong" ones are never part of
 * a number, a date or a selection label, so they are the only ones used there.
 */
export const SEPARATORS = ",;\n\t";
export const STRONG_SEPARATORS = ";\n\t";

const SEPARATOR_REGEX = (separators) => new RegExp(`[${separators.replace("\n", "\\n")}]`);

/*
 * A term is, in this order: blanks (never a separator), an optional `=` that
 * asks for an exact match, and then either a double quoted text, which keeps
 * its separators, or anything up to the next separator. Quotes only count when
 * they wrap the whole term, so values such as `12" pipe` are left untouched.
 */
function termRegex(separators, exactPrefix) {
    const set = `[${separators.replace("\n", "\\n")}]`;
    const blank = "[^\\S\\n\\t]*";
    return new RegExp(
        `${blank}${exactPrefix ? "(=?)" : "()"}${blank}` +
            `(?:"([^"]*)"${blank}(?=${set}|$)|([^${separators.replace("\n", "\\n")}]*))(${set}|$)`,
        "y",
    );
}

/**
 * Tell if the query is a list, that is, if it contains a separator.
 *
 * @param {string} query
 * @param {string} [separators]
 * @returns {boolean}
 */
export function hasSeparator(query, separators = SEPARATORS) {
    return SEPARATOR_REGEX(separators).test(query);
}

/**
 * Split a query into the list of values to search. Blank and repeated (case
 * insensitive) values are dropped.
 *
 * @param {string} query
 * @param {Object} [options]
 * @param {string} [options.separators]
 * @param {boolean} [options.exactPrefix=true] a leading `=` asks for an exact match
 * @returns {{ value: string, exact: boolean }[]}
 */
export function splitSearchTerms(query, { separators = SEPARATORS, exactPrefix = true } = {}) {
    const regex = termRegex(separators, exactPrefix);
    const terms = new Map();
    let end;
    query = query.replace(/\r\n?/g, "\n");
    do {
        const [, equal, quoted, plain, separator] = regex.exec(query);
        const value = (quoted ?? plain).trim();
        const exact = equal === "=";
        const key = `${exact}:${value.toLowerCase()}`;
        if (value && !terms.has(key)) {
            terms.set(key, { value, exact });
        }
        end = separator;
    } while (end);
    return [...terms.values()];
}

/**
 * Inverse of `splitSearchTerms`: a text that gives the same values back.
 *
 * @param {{ value: string, exact?: boolean }[]} terms
 * @returns {string}
 */
export function joinSearchTerms(terms) {
    const needsQuotes = SEPARATOR_REGEX(SEPARATORS);
    return terms
        .map(({ value, exact }) =>
            needsQuotes.test(value) || (!exact && value.startsWith("="))
                ? `${exact ? "=" : ""}"${value}"`
                : `${exact ? "=" : ""}${value}`,
        )
        .join(", ");
}

/**
 * Turn what was copied from a spreadsheet (one value per line, or per cell
 * when several columns are copied) into a text for the search bar. The browser
 * input would drop the line breaks, so this has to be done on the paste event.
 *
 * @param {string} text
 * @returns {string|null} null if the text is not made of several lines or cells
 */
export function normalizePastedText(text) {
    if (!/[\n\r\t]/.test(text)) {
        return null;
    }
    const values = text
        .split(/[\r\n\t]+/)
        .map((value) => value.trim())
        .filter(Boolean);
    return joinSearchTerms(values.map((value) => ({ value, exact: false })));
}
