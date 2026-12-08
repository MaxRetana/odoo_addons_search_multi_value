/** @odoo-module **/

import {
    editSearch,
    getFacetTexts,
    makeWithSearch,
    setupControlPanelServiceRegistry,
    validateSearch,
} from "@web/../tests/search/helpers";
import { makeFakeNotificationService } from "@web/../tests/helpers/mock_services";
import { click, nextTick, triggerEvent } from "@web/../tests/helpers/utils";
import { registry } from "@web/core/registry";
import { SearchBar } from "@web/search/search_bar/search_bar";

let currentBar;

async function mountSearchBar(searchField) {
    currentBar = await makeWithSearch({
        serverData: {
            models: {
                contact: {
                    fields: {
                        name: { string: "Name", type: "char" },
                        ref: { string: "Ref", type: "char" },
                        number: { string: "Number", type: "integer" },
                        birthday: { string: "Birthday", type: "date" },
                        state: {
                            string: "State",
                            type: "selection",
                            selection: [
                                ["draft", "Draft"],
                                ["done", "Done"],
                            ],
                        },
                    },
                    records: [
                        { id: 1, name: "ana", ref: "A1", number: 1, state: "draft" },
                        { id: 2, name: "luis", ref: "L2", number: 2, state: "done" },
                        { id: 3, name: "eva", ref: "E3", number: 3 },
                    ],
                },
            },
            views: { "contact,false,search": `<search>${searchField}</search>` },
        },
        resModel: "contact",
        Component: SearchBar,
        searchMenuTypes: [],
        searchViewId: false,
    });
    return currentBar;
}

async function search(searchField, query) {
    const searchBar = await mountSearchBar(searchField);
    await editSearch(currentBar, query);
    await validateSearch(currentBar);
    return searchBar.env.searchModel;
}

function mockNotifications(assert) {
    registry.category("services").add(
        "notification",
        makeFakeNotificationService((message, options) =>
            assert.step(`${options.type}: ${message}`)
        ),
        { force: true }
    );
}

function pasteInSearchInput(text) {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", text);
    const event = new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true });
    currentBar.el.querySelector(".o_searchview_input").dispatchEvent(event);
    return event;
}

QUnit.module("web_search_multi_value", (hooks) => {
    hooks.beforeEach(() => {
        setupControlPanelServiceRegistry();
    });

    QUnit.module("SearchBar");

    QUnit.test("each value becomes an alternative of the same filter", async (assert) => {
        const searchModel = await search(`<field name="name"/>`, "ana, luis,eva");

        assert.deepEqual(
            getFacetTexts(currentBar).map((text) => text.replace(/\s+/g, "")),
            ["Name(3values)anaorluisoreva"]
        );
        assert.deepEqual(searchModel.domain, [
            "|",
            ["name", "ilike", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["name", "ilike", "eva"],
        ]);
    });

    QUnit.test("the search is only notified once", async (assert) => {
        const searchBar = await mountSearchBar(`<field name="name"/>`);
        searchBar.env.searchModel.on("update", null, () => assert.step("update"));
        await editSearch(currentBar, "ana,luis,eva");
        await validateSearch(currentBar);

        assert.verifySteps(["update"]);
    });

    QUnit.test("filter_domain of the search view is applied to each value", async (assert) => {
        const searchModel = await search(
            `<field name="name" filter_domain="['|', ('name', 'ilike', self), ('ref', '=', self)]"/>`,
            "ana,luis"
        );

        assert.deepEqual(searchModel.domain, [
            "|",
            "|",
            ["name", "ilike", "ana"],
            ["ref", "=", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["ref", "=", "luis"],
        ]);
    });

    QUnit.test("a text without separators keeps the native behavior", async (assert) => {
        const searchModel = await search(`<field name="name"/>`, "ana luis");

        assert.deepEqual(searchModel.domain, [["name", "ilike", "ana luis"]]);
    });

    QUnit.test("semicolons and tabs separate the values", async (assert) => {
        const searchModel = await search(`<field name="name"/>`, "ana;luis\teva");

        assert.deepEqual(searchModel.domain, [
            "|",
            ["name", "ilike", "ana"],
            "|",
            ["name", "ilike", "luis"],
            ["name", "ilike", "eva"],
        ]);
    });

    QUnit.test("a leading = looks for the exact value", async (assert) => {
        const searchModel = await search(`<field name="name"/>`, "=ana, luis");

        assert.deepEqual(
            getFacetTexts(currentBar).map((text) => text.replace(/\s+/g, "")),
            ["Name(2values)=anaorluis"]
        );
        assert.deepEqual(searchModel.domain, [
            "|",
            ["name", "=", "ana"],
            ["name", "ilike", "luis"],
        ]);
    });

    QUnit.test("a single exact value is searched too", async (assert) => {
        const searchModel = await search(`<field name="name"/>`, "=ana");

        assert.deepEqual(searchModel.domain, [["name", "=", "ana"]]);
    });

    QUnit.test("a leading = is kept as text when the view has a filter_domain", async (assert) => {
        const searchModel = await search(
            `<field name="name" filter_domain="[('name', 'ilike', self)]"/>`,
            "=ana,luis"
        );

        assert.deepEqual(searchModel.domain, [
            "|",
            ["name", "ilike", "=ana"],
            ["name", "ilike", "luis"],
        ]);
    });

    QUnit.test("numeric fields keep the comma as part of the number", async (assert) => {
        const searchModel = await search(`<field name="number"/>`, "1,234");

        assert.deepEqual(searchModel.domain, [["number", "=", 1234]]);
    });

    QUnit.test("numeric fields are split by the strong separators", async (assert) => {
        const searchModel = await search(`<field name="number"/>`, "1;2\t3");

        assert.deepEqual(
            getFacetTexts(currentBar).map((text) => text.replace(/\s+/g, "")),
            ["Number(3values)1or2or3"]
        );
        assert.deepEqual(searchModel.domain, [
            "|",
            ["number", "=", 1],
            "|",
            ["number", "=", 2],
            ["number", "=", 3],
        ]);
    });

    QUnit.test("dates are split by the strong separators", async (assert) => {
        const searchModel = await search(`<field name="birthday"/>`, "01/15/2024;02/20/2024");

        assert.deepEqual(searchModel.domain, [
            "|",
            ["birthday", "=", "2024-01-15"],
            ["birthday", "=", "2024-02-20"],
        ]);
    });

    QUnit.test("selection options are looked up by label", async (assert) => {
        const searchModel = await search(`<field name="state"/>`, "draft; Done");

        assert.deepEqual(searchModel.domain, [
            "|",
            ["state", "=", "draft"],
            ["state", "=", "done"],
        ]);
    });

    QUnit.test("the drop-down offers to search every value in all the fields", async (assert) => {
        const searchBar = await mountSearchBar(`<field name="name"/><field name="ref"/>`);
        await editSearch(currentBar, "ana,L2");
        const items = () => [...currentBar.el.querySelectorAll(".o_searchview_autocomplete li")];
        await click(items().find((el) => el.textContent.includes("All fields")));

        assert.deepEqual(
            getFacetTexts(currentBar).map((text) => text.replace(/\s+/g, "")),
            ["Allfields(2values)anaorL2"]
        );
        assert.deepEqual(searchBar.env.searchModel.domain, [
            "|",
            "|",
            ["name", "ilike", "ana"],
            ["ref", "ilike", "ana"],
            "|",
            ["name", "ilike", "L2"],
            ["ref", "ilike", "L2"],
        ]);

        // The hidden item is not offered as one more field.
        await click(currentBar.el.querySelector(".o_facet_remove"));
        await editSearch(currentBar, "ana");
        assert.strictEqual(items().length, 2);
        assert.notOk(items().some((el) => el.textContent.includes("All fields")));
    });

    QUnit.test("tells which values were not found", async (assert) => {
        mockNotifications(assert);
        await search(`<field name="name"/>`, "ana, zed, =eva, =Luis, bob");
        await nextTick();

        assert.verifySteps(["warning: 2 of 5 values found. Not found: zed, =Luis, bob"]);
    });

    QUnit.test("tells when every value was found", async (assert) => {
        mockNotifications(assert);
        await search(`<field name="name"/>`, "ana;luis");
        await nextTick();

        assert.verifySteps(["success: All 2 values were found."]);
    });

    QUnit.test("a column pasted from a spreadsheet becomes a list of values", async (assert) => {
        await mountSearchBar(`<field name="name"/>`);
        currentBar.el.querySelector(".o_searchview_input").focus();
        pasteInSearchInput("ana\r\nluis\r\nAcme, Inc.\r\n");
        await nextTick();

        assert.strictEqual(
            currentBar.el.querySelector(".o_searchview_input").value,
            'ana, luis, "Acme, Inc."'
        );
        assert.strictEqual(currentBar.el.querySelectorAll(".o_searchview_autocomplete li").length, 1);
    });

    QUnit.test("a text without line breaks is pasted as usual", async (assert) => {
        await mountSearchBar(`<field name="name"/>`);
        const event = pasteInSearchInput("ana,luis");

        assert.notOk(event.defaultPrevented);
    });

    QUnit.test("double click on the values takes them back to the search input", async (assert) => {
        const searchModel = await search(`<field name="name"/>`, '=ana, "Acme, Inc.", luis');
        assert.notDeepEqual(searchModel.domain, []);

        await triggerEvent(currentBar.el, ".o_facet_values", "dblclick");

        assert.deepEqual(getFacetTexts(currentBar), []);
        assert.deepEqual(searchModel.domain, []);
        assert.strictEqual(
            currentBar.el.querySelector(".o_searchview_input").value,
            '=ana, "Acme, Inc.", luis'
        );
    });
});
