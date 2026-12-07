/** @odoo-module **/

import SearchBar from "web.SearchBar";
import { patch } from "@web/core/utils/patch";
import { splitSearchTerms } from "../search/split_search_terms";

// Numbers and dates are excluded: there the comma is part of the value.
const MULTI_VALUE_TYPES = ["char", "html", "many2many", "many2one", "one2many", "text"];

/**
 * In Odoo 15 the list, kanban and form views still use the legacy search bar.
 * The `@web/search` one (patched in `../search`) only serves graph and pivot.
 */
patch(SearchBar.prototype, "web_search_multi_value.LegacySearchBar", {
    _selectSource(source) {
        // Child sources are precise records picked by the user (they carry a value).
        const isTypedText =
            source.active &&
            !source.parent &&
            !("value" in source) &&
            MULTI_VALUE_TYPES.includes(source.type);
        const terms =
            isTypedText && this.state.inputValue.includes(",")
                ? splitSearchTerms(this.state.inputValue)
                : [];
        if (!terms.length) {
            return this._super(...arguments);
        }
        const operator = source.filterOperator || source.operator;
        this.model.dispatch(
            "addMultipleAutoCompletionValues",
            terms.map((term) => ({
                filterId: source.filterId,
                label: term,
                operator,
                value: this._parseWithSource(term, source),
            }))
        );
        this._closeAutoComplete();
    },
});
