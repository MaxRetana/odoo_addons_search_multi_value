/** @odoo-module **/

import {
    editSearch,
    getFacetTexts,
    makeWithSearch,
    setupControlPanelServiceRegistry,
    validateSearch,
} from "@web/../tests/search/helpers";
import { getFixture } from "@web/../tests/helpers/utils";
import { SearchBar } from "@web/search/search_bar/search_bar";

async function mountSearchBar(searchField) {
    return makeWithSearch({
        serverData: {
            models: {
                contact: {
                    fields: {
                        name: { string: "Name", type: "char" },
                        ref: { string: "Ref", type: "char" },
                        number: { string: "Number", type: "integer" },
                    },
                    records: [],
                },
            },
            views: { "contact,false,search": `<search>${searchField}</search>` },
        },
        resModel: "contact",
        Component: SearchBar,
        searchMenuTypes: [],
        searchViewId: false,
    });
}

async function search(searchField, query) {
    const searchBar = await mountSearchBar(searchField);
    await editSearch(target, query);
    await validateSearch(target);
    return searchBar;
}

let target;

QUnit.module("web_search_multi_value", (hooks) => {
    hooks.beforeEach(() => {
        target = getFixture();
        setupControlPanelServiceRegistry();
    });

    QUnit.module("SearchBar");

    QUnit.test("each value becomes an alternative of the same filter", async (assert) => {
        const searchBar = await search(`<field name="name"/>`, "ana, luis,eva");

        assert.deepEqual(
            getFacetTexts(target).map((text) => text.replace(/\s+/g, "")),
            ["Nameanaorluisoreva"]
        );
        assert.deepEqual(searchBar.env.searchModel.domain, [
            "|",
            ["name", "ilike", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["name", "ilike", "eva"],
        ]);
    });

    QUnit.test("the search is only notified once", async (assert) => {
        const searchBar = await mountSearchBar(`<field name="name"/>`);
        searchBar.env.searchModel.addEventListener("update", () => assert.step("update"));
        await editSearch(target, "ana,luis,eva");
        await validateSearch(target);

        assert.verifySteps(["update"]);
    });

    QUnit.test("filter_domain of the search view is applied to each value", async (assert) => {
        const searchBar = await search(
            `<field name="name" filter_domain="['|', ('name', 'ilike', self), ('ref', '=', self)]"/>`,
            "ana,luis"
        );

        assert.deepEqual(searchBar.env.searchModel.domain, [
            "|",
            "|",
            ["name", "ilike", "ana"],
            ["ref", "=", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["ref", "=", "luis"],
        ]);
    });

    QUnit.test("a text without commas keeps the native behavior", async (assert) => {
        const searchBar = await search(`<field name="name"/>`, "ana luis");

        assert.deepEqual(searchBar.env.searchModel.domain, [["name", "ilike", "ana luis"]]);
    });

    QUnit.test("numeric fields are not split", async (assert) => {
        const searchBar = await search(`<field name="number"/>`, "1,234");

        assert.deepEqual(searchBar.env.searchModel.domain, [["number", "=", 1234]]);
    });
});
