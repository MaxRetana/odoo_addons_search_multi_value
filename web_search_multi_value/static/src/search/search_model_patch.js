/** @odoo-module **/

import { Domain } from "@web/core/domain";
import { _t } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { sprintf } from "@web/core/utils/strings";
import { SearchModel } from "@web/search/search_model";

// Numbers and dates are excluded: there the comma is part of the value.
export const MULTI_VALUE_TYPES = ["char", "html", "many2many", "many2one", "one2many", "text"];

patch(SearchModel.prototype, "web_search_multi_value.SearchModel", {
    /**
     * Same as `addAutoCompletionValues` for several values, but the view is
     * only reloaded once, after the last one has been added.
     *
     * @param {number} searchItemId
     * @param {Object[]} autocompleteValues non empty list
     */
    addMultipleAutoCompletionValues(searchItemId, autocompleteValues) {
        this.blockNotification = true;
        for (const autocompleteValue of autocompleteValues.slice(0, -1)) {
            this.addAutoCompletionValues(searchItemId, autocompleteValue);
        }
        this.blockNotification = false;
        this.addAutoCompletionValues(searchItemId, autocompleteValues[autocompleteValues.length - 1]);
    },

    /**
     * The id of a hidden search item that looks for each value in all the text
     * fields of the search view at once. It is created the first time it is
     * needed. Returns `null` if the search view has less than two of them.
     *
     * @returns {number|null}
     */
    getAllFieldsSearchItemId() {
        const existing = Object.values(this.searchItems).find((item) => item.allFieldsItemIds);
        if (existing) {
            return existing.id;
        }
        const sources = this.getSearchItems(
            (item) =>
                item.type === "field" &&
                !item.allFieldsItemIds &&
                MULTI_VALUE_TYPES.includes(item.fieldType),
        );
        if (sources.length < 2) {
            return null;
        }
        const id = this.nextId;
        this._createGroupOfSearchItems([
            {
                type: "field",
                fieldName: sources[0].fieldName,
                fieldType: "char",
                description: _t("All fields"),
                // Hidden so that it is not offered as one more field of the view.
                invisible: "True",
                allFieldsItemIds: sources.map((source) => source.id),
            },
        ]);
        return id;
    },

    _getFieldDomain(field, autocompleteValues) {
        if (!field.allFieldsItemIds) {
            return this._super(...arguments);
        }
        // Each value is looked for in every field, using what each field defines
        // (its `filter_domain` or operator).
        const domains = autocompleteValues.map((autocompleteValue) =>
            Domain.or(
                field.allFieldsItemIds.map((id) => {
                    const source = this.searchItems[id];
                    return this._super(
                        source,
                        [
                            {
                                ...autocompleteValue,
                                label: String(autocompleteValue.value),
                                operator: autocompleteValue.exact
                                    ? "="
                                    : source.operator || "ilike",
                            },
                        ],
                    );
                }),
            ),
        );
        return Domain.or(domains);
    },

    _getFacets() {
        const facets = this._super(...arguments);
        for (const facet of facets) {
            if (facet.type === "field" && facet.values.length > 1) {
                facet.tooltip = sprintf(
                    _t("%(title)s: %(values)s\nDouble-click the values to edit the list."),
                    { title: facet.title, values: facet.values.join(", ") }
                );
                facet.title = sprintf(_t("%(title)s (%(count)s values)"), {
                    title: facet.title,
                    count: facet.values.length,
                });
            }
        }
        return facets;
    },
});
