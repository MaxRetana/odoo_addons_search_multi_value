import { describe, expect, test } from "@odoo/hoot";
import { click, keyDown, keyUp, queryOne } from "@odoo/hoot-dom";
import { animationFrame } from "@odoo/hoot-mock";
import {
    contains,
    defineModels,
    editSearch,
    fields,
    getFacetTexts,
    mockService,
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
    birthday = fields.Date();
    state = fields.Selection({
        selection: [
            ["draft", "Draft"],
            ["done", "Done"],
        ],
    });

    _records = [
        { id: 1, name: "ana", ref: "A1", number: 1, state: "draft" },
        { id: 2, name: "luis", ref: "L2", number: 2, state: "done" },
        { id: 3, name: "eva", ref: "E3", number: 3 },
    ];
}

defineModels([Contact]);

async function mountSearchBar(searchField) {
    return mountWithSearch(SearchBar, {
        resModel: "contact",
        searchMenuTypes: [],
        searchViewId: false,
        searchViewArch: `<search>${searchField}</search>`,
    });
}

async function search(searchField, query) {
    const component = await mountSearchBar(searchField);
    await editSearch(query);
    await validateSearch();
    return component.env.searchModel;
}

function pasteInSearchInput(text) {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    queryOne(".o_searchview_input").dispatchEvent(
        new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
}

describe("web_search_multi_value", () => {
    test("each value becomes an alternative of the same filter", async () => {
        const searchModel = await search(`<field name="name"/>`, "ana, luis,eva");

        expect(getFacetTexts()).toEqual(["Name (3 values)\nana\nor\nluis\nor\neva"]);
        expect(searchModel.domain).toEqual([
            "|",
            ["name", "ilike", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["name", "ilike", "eva"],
        ]);
    });

    test("the search is only notified once", async () => {
        const component = await mountSearchBar(`<field name="name"/>`);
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

    test("a text without separators keeps the native behavior", async () => {
        const searchModel = await search(`<field name="name"/>`, "ana luis");

        expect(searchModel.domain).toEqual([["name", "ilike", "ana luis"]]);
    });

    test("semicolons and tabs separate the values", async () => {
        const searchModel = await search(`<field name="name"/>`, "ana;luis\teva");

        expect(searchModel.domain).toEqual([
            "|",
            ["name", "ilike", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["name", "ilike", "eva"],
        ]);
    });

    test("a leading = looks for the exact value", async () => {
        const searchModel = await search(`<field name="name"/>`, "=ana, luis");

        expect(getFacetTexts()).toEqual(["Name (2 values)\n=ana\nor\nluis"]);
        expect(searchModel.domain).toEqual([
            "|",
            ["name", "=", "ana"],
            ["name", "ilike", "luis"],
        ]);
    });

    test("a single exact value is searched too", async () => {
        const searchModel = await search(`<field name="name"/>`, "=ana");

        expect(searchModel.domain).toEqual([["name", "=", "ana"]]);
    });

    test("a leading = is kept as text when the view has a filter_domain", async () => {
        const searchModel = await search(
            `<field name="name" filter_domain="[('name', 'ilike', self)]"/>`,
            "=ana,luis",
        );

        expect(searchModel.domain).toEqual([
            "|",
            ["name", "ilike", "=ana"],
            ["name", "ilike", "luis"],
        ]);
    });

    test("numeric fields keep the comma as part of the number", async () => {
        const searchModel = await search(`<field name="number"/>`, "1,234");

        expect(searchModel.domain).toEqual([["number", "=", 1234]]);
    });

    test("numeric fields are split by the strong separators", async () => {
        const searchModel = await search(`<field name="number"/>`, "1;2\t3");

        expect(getFacetTexts()).toEqual(["Number (3 values)\n1\nor\n2\nor\n3"]);
        expect(searchModel.domain).toEqual([
            "|",
            ["number", "=", 1],
            "|",
            ["number", "=", 2],
            ["number", "=", 3],
        ]);
    });

    test("dates are split by the strong separators", async () => {
        const searchModel = await search(`<field name="birthday"/>`, "01/15/2024;02/20/2024");

        expect(searchModel.domain).toEqual([
            "|",
            ["birthday", "=", "2024-01-15"],
            ["birthday", "=", "2024-02-20"],
        ]);
    });

    test("selection options are looked up by label", async () => {
        const searchModel = await search(`<field name="state"/>`, "draft; Done");

        expect(searchModel.domain).toEqual([
            "|",
            ["state", "=", "draft"],
            ["state", "=", "done"],
        ]);
    });

    test("the drop-down offers to search every value in all the fields", async () => {
        const component = await mountSearchBar(`<field name="name"/><field name="ref"/>`);
        await editSearch("ana,L2");
        await contains(".o_searchview_autocomplete .o-dropdown-item:contains(All fields)").click();

        expect(getFacetTexts()).toEqual(["All fields (2 values)\nana\nor\nL2"]);
        expect(component.env.searchModel.domain).toEqual([
            "|",
            "|",
            ["name", "ilike", "ana"],
            ["ref", "ilike", "ana"],
            "|",
            ["name", "ilike", "L2"],
            ["ref", "ilike", "L2"],
        ]);

        // The hidden item is not offered as one more field.
        await contains(".o_facet_remove").click();
        await editSearch("ana");
        expect(".o_searchview_autocomplete .o-dropdown-item").toHaveCount(3);
        expect(".o_searchview_autocomplete .o-dropdown-item:contains(All fields)").toHaveCount(0);
    });

    test("tells which values were not found", async () => {
        mockService("notification", () => ({
            add: (message, options) => expect.step(`${options.type}: ${message}`),
        }));
        await search(`<field name="name"/>`, "ana, zed, =eva, =Luis, bob");
        await animationFrame();

        expect.verifySteps(["warning: 2 of 5 values found. Not found: zed, =Luis, bob"]);
    });

    test("tells when every value was found", async () => {
        mockService("notification", () => ({
            add: (message, options) => expect.step(`${options.type}: ${message}`),
        }));
        await search(`<field name="name"/>`, "ana;luis");
        await animationFrame();

        expect.verifySteps(["success: All 2 values were found."]);
    });

    test("a column pasted from a spreadsheet becomes a list of values", async () => {
        await mountSearchBar(`<field name="name"/>`);
        await contains(".o_searchview_input").focus();
        pasteInSearchInput("ana\r\nluis\r\nAcme, Inc.\r\n");
        await animationFrame();

        expect(".o_searchview_input").toHaveValue('ana, luis, "Acme, Inc."');
        expect(".o_searchview_autocomplete .o-dropdown-item").toHaveCount(2);
    });

    test("a text without line breaks is pasted as usual", async () => {
        await mountSearchBar(`<field name="name"/>`);
        await contains(".o_searchview_input").focus();
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", "ana,luis");
        const event = new ClipboardEvent("paste", {
            clipboardData,
            bubbles: true,
            cancelable: true,
        });
        queryOne(".o_searchview_input").dispatchEvent(event);

        expect(event.defaultPrevented).toBe(false);
    });

    test("alt click on a filter takes its values back to the search input", async () => {
        const searchModel = await search(`<field name="name"/>`, '=ana, "Acme, Inc.", luis');
        expect(searchModel.domain).not.toHaveLength(0);

        await keyDown("alt");
        await click(".o_facet_values");
        await keyUp("alt");
        await animationFrame();

        expect(getFacetTexts()).toEqual([]);
        expect(searchModel.domain).toEqual([]);
        expect(".o_searchview_input").toHaveValue('=ana, "Acme, Inc.", luis');
    });
});
