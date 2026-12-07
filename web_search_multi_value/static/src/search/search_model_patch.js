/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { SearchModel } from "@web/search/search_model";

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
});
