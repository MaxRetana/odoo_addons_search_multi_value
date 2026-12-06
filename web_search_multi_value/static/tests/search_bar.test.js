import { describe, expect, test } from "@odoo/hoot";
import {
    defineModels,
    editSearch,
    fields,
    getFacetTexts,
    models,
    mountWithSearch,
    validateSearch,
} from "@web/../tests/web_test_helpers";
import { SearchBar } from "@web/search/search_bar/search_bar";

class Contact extends models.Model {
    _name = "contact";

    name = fields.Char();
    ref = fields.Char();
    number = fields.Integer();
}

defineModels([Contact]);

async function search(searchField, query) {
    const component = await mountWithSearch(SearchBar, {
        resModel: "contact",
        searchMenuTypes: [],
        searchViewId: false,
        searchViewArch: `<search>${searchField}</search>`,
    });
    await editSearch(query);
    await validateSearch();
    return component.env.searchModel;
}

describe("web_search_multi_value", () => {
    test("each value becomes an alternative of the same filter", async () => {
        const searchModel = await search(`<field name="name"/>`, "ana, luis,eva");

        expect(getFacetTexts()).toEqual(["Name\nana\nor\nluis\nor\neva"]);
        expect(searchModel.domain).toEqual([
            "|",
            ["name", "ilike", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["name", "ilike", "eva"],
        ]);
    });

    test("the search is only notified once", async () => {
        const component = await mountWithSearch(SearchBar, {
            resModel: "contact",
            searchMenuTypes: [],
            searchViewId: false,
            searchViewArch: `<search><field name="name"/></search>`,
        });
        component.env.searchModel.addEventListener("update", () => expect.step("update"));
        await editSearch("ana,luis,eva");
        await validateSearch();

        expect.verifySteps(["update"]);
    });

    test("filter_domain of the search view is applied to each value", async () => {
        const searchModel = await search(
            `<field name="name" filter_domain="['|', ('name', 'ilike', self), ('ref', '=', self)]"/>`,
            "ana,luis",
        );

        expect(searchModel.domain).toEqual([
            "|",
            "|",
            ["name", "ilike", "ana"],
            ["ref", "=", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["ref", "=", "luis"],
        ]);
    });

    test("a text without commas keeps the native behavior", async () => {
        const searchModel = await search(`<field name="name"/>`, "ana luis");

        expect(searchModel.domain).toEqual([["name", "ilike", "ana luis"]]);
    });

    test("numeric fields are not split", async () => {
        const searchModel = await search(`<field name="number"/>`, "1,234");

        expect(searchModel.domain).toEqual([["number", "=", 1234]]);
    });
});
