/** @odoo-module **/

import { createWebClient, doAction } from "@web/../tests/webclient/helpers";
import { editSearch, getFacetTexts, validateSearch } from "@web/../tests/search/helpers";

let serverData;

/**
 * In Odoo 15 the list view still uses the legacy search bar.
 */
async function search(query, searchField = `<field name="foo"/>`) {
    serverData.views["partner,false,search"] = `<search>${searchField}</search>`;
    const domains = [];
    const webClient = await createWebClient({
        serverData,
        mockRPC(route, args) {
            if (route === "/web/dataset/search_read") {
                domains.push(args.domain);
            }
        },
    });
    await doAction(webClient, 1);
    domains.length = 0;
    await editSearch(webClient, query);
    await validateSearch(webClient);
    return { webClient, domains };
}

const facetTexts = (webClient) =>
    getFacetTexts(webClient).map((text) => text.replace(/\s+/g, ""));

QUnit.module("web_search_multi_value", (hooks) => {
    hooks.beforeEach(() => {
        serverData = {
            models: {
                partner: {
                    fields: {
                        foo: { string: "Foo", type: "char" },
                        ref: { string: "Ref", type: "char" },
                        number: { string: "Number", type: "integer" },
                    },
                    records: [{ id: 1, display_name: "First", foo: "yop", ref: "r1", number: 1 }],
                },
            },
            views: { "partner,false,list": `<tree><field name="foo"/></tree>` },
            actions: {
                1: {
                    id: 1,
                    name: "Partners Action",
                    res_model: "partner",
                    search_view_id: [false, "search"],
                    type: "ir.actions.act_window",
                    views: [[false, "list"]],
                },
            },
        };
    });

    QUnit.module("Legacy SearchBar (list view)");

    QUnit.test("each value becomes an alternative of the same filter", async (assert) => {
        const { webClient, domains } = await search("ana, luis,eva");

        assert.deepEqual(facetTexts(webClient), ["Fooanaorluisoreva"]);
        assert.deepEqual(domains, [
            [
                "|",
                "|",
                ["foo", "ilike", "ana"],
                ["foo", "ilike", "luis"],
                ["foo", "ilike", "eva"],
            ],
        ]);
    });

    QUnit.test("the list is only reloaded once", async (assert) => {
        const { domains } = await search("ana,luis,eva");

        assert.strictEqual(domains.length, 1);
    });

    QUnit.test("filter_domain of the search view is applied to each value", async (assert) => {
        const { domains } = await search(
            "ana,luis",
            `<field name="foo" filter_domain="['|', ('foo', 'ilike', self), ('ref', '=', self)]"/>`
        );

        assert.deepEqual(domains, [
            [
                "|",
                "|",
                ["foo", "ilike", "ana"],
                ["ref", "=", "ana"],
                "|",
                ["foo", "ilike", "luis"],
                ["ref", "=", "luis"],
            ],
        ]);
    });

    QUnit.test("a text without commas keeps the native behavior", async (assert) => {
        const { domains } = await search("ana luis");

        assert.deepEqual(domains, [[["foo", "ilike", "ana luis"]]]);
    });

    QUnit.test("numeric fields are not split", async (assert) => {
        const { domains } = await search("1,234", `<field name="number"/>`);

        assert.deepEqual(domains, [[["number", "=", 1234]]]);
    });
});
