/** @odoo-module **/

import ControlPanelModelExtension from "web/static/src/js/control_panel/control_panel_model_extension.js";
import { patch } from "@web/core/utils/patch";

patch(
    ControlPanelModelExtension.prototype,
    "web_search_multi_value.LegacyControlPanelModelExtension",
    {
        /**
         * Same as `addAutoCompletionValues` for several values. Being a single
         * dispatch, the view is only reloaded once.
         *
         * @param {Object[]} autocompleteValues list of `{ filterId, label, value, operator }`
         */
        addMultipleAutoCompletionValues(autocompleteValues) {
            for (const autocompleteValue of autocompleteValues) {
                this.addAutoCompletionValues(autocompleteValue);
            }
        },
    }
);
