import { describe, expect, test } from "@odoo/hoot";
import { splitSearchTerms } from "@web_search_multi_value/search/split_search_terms";

describe.current.tags("headless");

describe("web_search_multi_value", () => {
    test("splits on commas, trimming blanks and duplicates", () => {
        expect(splitSearchTerms(" ana , luis,,ANA, eva ,")).toEqual(["ana", "luis", "eva"]);
        expect(splitSearchTerms(" , ,")).toEqual([]);
    });

    test("double quotes keep the commas of a value", () => {
        expect(splitSearchTerms('"Acme, Inc.", Globex')).toEqual(["Acme, Inc.", "Globex"]);
    });

    test("quotes that do not wrap a whole value are kept", () => {
        expect(splitSearchTerms('12" pipe,15" pipe')).toEqual(['12" pipe', '15" pipe']);
        expect(splitSearchTerms('"abc" def,x')).toEqual(['"abc" def', "x"]);
    });
});
