import { describe, expect, test } from "@odoo/hoot";
import {
    hasSeparator,
    joinSearchTerms,
    normalizePastedText,
    splitSearchTerms,
    STRONG_SEPARATORS,
} from "@web_search_multi_value/search/split_search_terms";

describe.current.tags("headless");

const values = (query, options) => splitSearchTerms(query, options).map((term) => term.value);

describe("web_search_multi_value", () => {
    test("splits on commas, trimming blanks and duplicates", () => {
        expect(values(" ana , luis,,ANA, eva ,")).toEqual(["ana", "luis", "eva"]);
        expect(values(" , ,")).toEqual([]);
    });

    test("semicolons, line breaks and tabs are separators too", () => {
        expect(values("ana;luis\neva\tleo\r\nzoe")).toEqual(["ana", "luis", "eva", "leo", "zoe"]);
        expect(hasSeparator("ana luis")).toBe(false);
        expect(hasSeparator("ana;luis")).toBe(true);
    });

    test("the strong separators leave the commas alone", () => {
        expect(values("1,234;5,6", { separators: STRONG_SEPARATORS })).toEqual(["1,234", "5,6"]);
        expect(hasSeparator("1,234", STRONG_SEPARATORS)).toBe(false);
    });

    test("double quotes keep the separators of a value", () => {
        expect(values('"Acme, Inc.", Globex')).toEqual(["Acme, Inc.", "Globex"]);
        expect(values('"a;b"\n"c\td"')).toEqual(["a;b", "c\td"]);
    });

    test("quotes that do not wrap a whole value are kept", () => {
        expect(values('12" pipe,15" pipe')).toEqual(['12" pipe', '15" pipe']);
        expect(values('"abc" def,x')).toEqual(['"abc" def', "x"]);
    });

    test("a leading = asks for an exact match", () => {
        expect(splitSearchTerms('=ana, = "Acme, Inc.", luis, "=raw"')).toEqual([
            { value: "ana", exact: true },
            { value: "Acme, Inc.", exact: true },
            { value: "luis", exact: false },
            { value: "=raw", exact: false },
        ]);
        expect(splitSearchTerms("=ana,ana")).toHaveLength(2);
        expect(splitSearchTerms("=ana", { exactPrefix: false })).toEqual([
            { value: "=ana", exact: false },
        ]);
    });

    test("joinSearchTerms is the inverse of splitSearchTerms", () => {
        const terms = [
            { value: "ana", exact: false },
            { value: "Acme, Inc.", exact: true },
            { value: "=raw", exact: false },
        ];
        expect(joinSearchTerms(terms)).toBe('ana, ="Acme, Inc.", "=raw"');
        expect(splitSearchTerms(joinSearchTerms(terms))).toEqual(terms);
    });

    test("pasted spreadsheet cells become a list of values", () => {
        expect(normalizePastedText("ana\r\nluis\r\nAcme, Inc.\r\n")).toBe('ana, luis, "Acme, Inc."');
        expect(normalizePastedText("ana\tluis\n")).toBe("ana, luis");
        expect(normalizePastedText("ana,luis")).toBe(null);
    });
});
