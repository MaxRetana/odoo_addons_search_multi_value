/** @odoo-module **/

import { createWebClient, doAction } from "@web/../tests/webclient/helpers";
import { editSearch, getFacetTexts, validateSearch } from "@web/../tests/search/helpers";
import { makeFakeNotificationService } from "@web/../tests/helpers/mock_services";
import { click, nextTick, triggerEvent } from "@web/../tests/helpers/utils";
import { registry } from "@web/core/registry";

let serverData;

/**
 * In Odoo 15 the list view still uses the legacy search bar.
 */
async function search(query, searchField = `<field name="foo"/>`, { notify } = {}) {
    serverData.views["partner,false,search"] = `<search>${searchField}</search>`;
    if (notify) {
        registry
            .category("services")
            .add("notification", makeFakeNotificationService(notify), { force: true });
    }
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

const records = [
    { id: 1, display_name: "First", foo: "ana", ref: "A1", number: 1, state: "draft" },
    { id: 2, display_name: "Second", foo: "luis", ref: "L2", number: 2, state: "done" },
    { id: 3, display_name: "Third", foo: "eva", ref: "E3", number: 3 },
];

QUnit.module("web_search_multi_value", (hooks) => {
    hooks.beforeEach(() => {
        serverData = {
            models: {
                partner: {
                    fields: {
                        foo: { string: "Foo", type: "char" },
                        ref: { string: "Ref", type: "char" },
                        number: { string: "Number", type: "integer" },
                        state: {
                            string: "State",
                            type: "selection",
                            selection: [
                                ["draft", "Draft"],
                                ["done", "Done"],
                            ],
                        },
                    },
                    records,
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

        assert.deepEqual(facetTexts(webClient), ["Foo(3values)anaorluisoreva"]);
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

    QUnit.test("a text without separators keeps the native behavior", async (assert) => {
        const { domains } = await search("ana luis");

        assert.deepEqual(domains, [[["foo", "ilike", "ana luis"]]]);
    });

    QUnit.test("semicolons and tabs separate the values", async (assert) => {
        const { domains } = await search("ana;luis\teva");

        assert.deepEqual(domains, [
            ["|", "|", ["foo", "ilike", "ana"], ["foo", "ilike", "luis"], ["foo", "ilike", "eva"]],
        ]);
    });

    QUnit.test("a leading = looks for the exact value", async (assert) => {
        const { webClient, domains } = await search("=ana, luis");

        assert.deepEqual(facetTexts(webClient), ["Foo(2values)=anaorluis"]);
        assert.deepEqual(domains, [["|", ["foo", "=", "ana"], ["foo", "ilike", "luis"]]]);
    });

    QUnit.test("a single exact value is searched too", async (assert) => {
        const { domains } = await search("=ana");

        assert.deepEqual(domains, [[["foo", "=", "ana"]]]);
    });

    QUnit.test("a leading = is kept as text when the view has a filter_domain", async (assert) => {
        const { domains } = await search(
            "=ana,luis",
            `<field name="foo" filter_domain="[('foo', 'ilike', self)]"/>`
        );

        assert.deepEqual(domains, [["|", ["foo", "ilike", "=ana"], ["foo", "ilike", "luis"]]]);
    });

    QUnit.test("numeric fields keep the comma as part of the number", async (assert) => {
        const { domains } = await search("1,234", `<field name="number"/>`);

        assert.deepEqual(domains, [[["number", "=", 1234]]]);
    });

    QUnit.test("numeric fields are split by the strong separators", async (assert) => {
        const { webClient, domains } = await search("1;2\t3", `<field name="number"/>`);

        assert.deepEqual(facetTexts(webClient), ["Number(3values)1or2or3"]);
        assert.deepEqual(domains, [
            ["|", "|", ["number", "=", 1], ["number", "=", 2], ["number", "=", 3]],
        ]);
    });

    QUnit.test("selection options are looked up by label", async (assert) => {
        const { domains } = await search("draft; Done", `<field name="state"/>`);

        assert.deepEqual(domains, [["|", ["state", "=", "draft"], ["state", "=", "done"]]]);
    });

    QUnit.test("the drop-down offers to search every value in all the fields", async (assert) => {
        const { webClient, domains } = await search(
            "ana,L2",
            `<field name="foo"/><field name="ref"/>`
        );
        // The first item is the first field: pick "All fields" instead.
        await click(webClient.el.querySelector(".o_facet_remove"));
        domains.length = 0;
        await editSearch(webClient, "ana,L2");
        const items = () => [...webClient.el.querySelectorAll(".o_searchview_autocomplete li")];
        await click(items().find((el) => el.textContent.includes("All fields")));

        assert.deepEqual(facetTexts(webClient), ["Allfields(2values)anaorL2"]);
        assert.deepEqual(domains, [
            [
                "|",
                "|",
                ["foo", "ilike", "ana"],
                ["ref", "ilike", "ana"],
                "|",
                ["foo", "ilike", "L2"],
                ["ref", "ilike", "L2"],
            ],
        ]);

        // The hidden filter is not offered as one more field.
        await click(webClient.el.querySelector(".o_facet_remove"));
        await editSearch(webClient, "ana");
        assert.strictEqual(items().length, 2);
        assert.notOk(items().some((el) => el.textContent.includes("All fields")));
    });

    QUnit.test("tells which values were not found", async (assert) => {
        await search("ana, zed, =eva, =Luis, bob", `<field name="foo"/>`, {
            notify: (message, options) => assert.step(`${options.type}: ${message}`),
        });
        await nextTick();

        assert.verifySteps(["warning: 2 of 5 values found. Not found: zed, =Luis, bob"]);
    });

    QUnit.test("tells when every value was found", async (assert) => {
        await search("ana;luis", `<field name="foo"/>`, {
            notify: (message, options) => assert.step(`${options.type}: ${message}`),
        });
        await nextTick();

        assert.verifySteps(["success: All 2 values were found."]);
    });

    QUnit.test("a column pasted from a spreadsheet becomes a list of values", async (assert) => {
        const { webClient } = await search("");
        const input = webClient.el.querySelector(".o_searchview_input");
        input.focus();
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", "ana\r\nluis\r\nAcme, Inc.\r\n");
        input.dispatchEvent(
            new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })
        );
        await nextTick();

        assert.strictEqual(input.value, 'ana, luis, "Acme, Inc."');
    });

    QUnit.test("a text without line breaks is pasted as usual", async (assert) => {
        const { webClient } = await search("");
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", "ana,luis");
        const event = new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true });
        webClient.el.querySelector(".o_searchview_input").dispatchEvent(event);

        assert.notOk(event.defaultPrevented);
    });

    QUnit.test("double click on the values takes them back to the search input", async (assert) => {
        const { webClient, domains } = await search('=ana, "Acme, Inc.", luis');
        assert.strictEqual(domains.length, 1);

        await triggerEvent(webClient.el, ".o_facet_values", "dblclick");

        assert.deepEqual(getFacetTexts(webClient), []);
        assert.strictEqual(
            webClient.el.querySelector(".o_searchview_input").value,
            '=ana, "Acme, Inc.", luis'
        );
    });
});
