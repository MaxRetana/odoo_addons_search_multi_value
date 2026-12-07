/** @odoo-module **/

import {
    hasSeparator,
    joinSearchTerms,
    normalizePastedText,
    splitSearchTerms,
    STRONG_SEPARATORS,
} from "@web_search_multi_value/search/split_search_terms";

const values = (query, options) => splitSearchTerms(query, options).map((term) => term.value);

QUnit.module("web_search_multi_value", () => {
    QUnit.module("splitSearchTerms");

    QUnit.test("splits on commas, trimming blanks and duplicates", (assert) => {
        assert.deepEqual(values(" ana , luis,,ANA, eva ,"), ["ana", "luis", "eva"]);
        assert.deepEqual(values(" , ,"), []);
    });

    QUnit.test("semicolons, line breaks and tabs are separators too", (assert) => {
        assert.deepEqual(values("ana;luis\neva\tleo\r\nzoe"), ["ana", "luis", "eva", "leo", "zoe"]);
        assert.notOk(hasSeparator("ana luis"));
        assert.ok(hasSeparator("ana;luis"));
    });

    QUnit.test("the strong separators leave the commas alone", (assert) => {
        assert.deepEqual(values("1,234;5,6", { separators: STRONG_SEPARATORS }), ["1,234", "5,6"]);
        assert.notOk(hasSeparator("1,234", STRONG_SEPARATORS));
    });

    QUnit.test("double quotes keep the separators of a value", (assert) => {
        assert.deepEqual(values('"Acme, Inc.", Globex'), ["Acme, Inc.", "Globex"]);
        assert.deepEqual(values('"a;b"\n"c\td"'), ["a;b", "c\td"]);
    });

    QUnit.test("quotes that do not wrap a whole value are kept", (assert) => {
        assert.deepEqual(values('12" pipe,15" pipe'), ['12" pipe', '15" pipe']);
        assert.deepEqual(values('"abc" def,x'), ['"abc" def', "x"]);
    });

    QUnit.test("a leading = asks for an exact match", (assert) => {
        assert.deepEqual(splitSearchTerms('=ana, = "Acme, Inc.", luis, "=raw"'), [
            { value: "ana", exact: true },
            { value: "Acme, Inc.", exact: true },
            { value: "luis", exact: false },
            { value: "=raw", exact: false },
        ]);
        assert.strictEqual(splitSearchTerms("=ana,ana").length, 2);
        assert.deepEqual(splitSearchTerms("=ana", { exactPrefix: false }), [
            { value: "=ana", exact: false },
        ]);
    });

    QUnit.test("joinSearchTerms is the inverse of splitSearchTerms", (assert) => {
        const terms = [
            { value: "ana", exact: false },
            { value: "Acme, Inc.", exact: true },
            { value: "=raw", exact: false },
        ];
        assert.strictEqual(joinSearchTerms(terms), 'ana, ="Acme, Inc.", "=raw"');
        assert.deepEqual(splitSearchTerms(joinSearchTerms(terms)), terms);
    });

    QUnit.test("pasted spreadsheet cells become a list of values", (assert) => {
        assert.strictEqual(
            normalizePastedText("ana\r\nluis\r\nAcme, Inc.\r\n"),
            'ana, luis, "Acme, Inc."'
        );
        assert.strictEqual(normalizePastedText("ana\tluis\n"), "ana, luis");
        assert.strictEqual(normalizePastedText("ana,luis"), null);
    });
});
