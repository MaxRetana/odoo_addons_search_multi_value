/** @odoo-module **/

import { splitSearchTerms } from "@web_search_multi_value/search/split_search_terms";

QUnit.module("web_search_multi_value", () => {
    QUnit.module("splitSearchTerms");

    QUnit.test("splits on commas, trimming blanks and duplicates", (assert) => {
        assert.deepEqual(splitSearchTerms(" ana , luis,,ANA, eva ,"), ["ana", "luis", "eva"]);
        assert.deepEqual(splitSearchTerms(" , ,"), []);
    });

    QUnit.test("double quotes keep the commas of a value", (assert) => {
        assert.deepEqual(splitSearchTerms('"Acme, Inc.", Globex'), ["Acme, Inc.", "Globex"]);
    });

    QUnit.test("quotes that do not wrap a whole value are kept", (assert) => {
        assert.deepEqual(splitSearchTerms('12" pipe,15" pipe'), ['12" pipe', '15" pipe']);
        assert.deepEqual(splitSearchTerms('"abc" def,x'), ['"abc" def', "x"]);
    });
});
