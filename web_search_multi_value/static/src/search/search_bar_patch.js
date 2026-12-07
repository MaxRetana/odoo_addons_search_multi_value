/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { SearchBar } from "@web/search/search_bar/search_bar";
import { splitSearchTerms } from "./split_search_terms";

// Numbers and dates are excluded: there the comma is part of the value.
const MULTI_VALUE_TYPES = ["char", "html", "many2many", "many2one", "one2many", "text"];

patch(SearchBar.prototype, {
    selectItem(item) {
        // Child items are precise records picked by the user.
        const isTypedText =
            !item.isChild &&
            !item.unselectable &&
            MULTI_VALUE_TYPES.includes(this.getFieldType(this.getSearchItem(item.searchItemId)));
        const terms =
            isTypedText && this.state.query.includes(",") ? splitSearchTerms(this.state.query) : [];
        if (!terms.length) {
            return super.selectItem(...arguments);
        }
        const { searchItemId, operator } = item;
        this.env.searchModel.addMultipleAutoCompletionValues(
            searchItemId,
            terms.map((term) => ({ label: term, operator, value: term })),
        );
        this.resetState();
    },
});
