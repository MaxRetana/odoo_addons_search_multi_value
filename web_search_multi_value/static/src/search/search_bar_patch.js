/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { SearchBar } from "@web/search/search_bar/search_bar";
import { splitSearchTerms } from "./split_search_terms";

// Numbers and dates are excluded: there the comma is part of the value.
const MULTI_VALUE_TYPES = ["char", "html", "many2many", "many2one", "one2many", "text"];

patch(SearchBar.prototype, "web_search_multi_value.SearchBar", {
    selectItem(item) {
        // Child items are precise records picked by the user.
        const isTypedText =
            !item.isChild &&
            !item.unselectable &&
            MULTI_VALUE_TYPES.includes(this._getItemFieldType(item));
        const terms =
            isTypedText && this.state.query.includes(",") ? splitSearchTerms(this.state.query) : [];
        if (!terms.length) {
            return this._super(...arguments);
        }
        const { searchItemId, operator } = item;
        this.env.searchModel.addMultipleAutoCompletionValues(
            searchItemId,
            terms.map((term) => ({ label: term, operator, value: term }))
        );
        this.resetState();
    },

    _getItemFieldType(item) {
        const searchItem = this.searchItems.find((i) => i.id === item.searchItemId);
        const { type } = this.fields[searchItem.fieldName];
        return type === "reference" ? "char" : type;
    },
});
