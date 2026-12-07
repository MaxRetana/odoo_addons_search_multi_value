/** @odoo-module **/

import ControlPanelModelExtension from "web/static/src/js/control_panel/control_panel_model_extension.js";
import Domain from "web.Domain";
import pyUtils from "web.py_utils";
import { _t } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { sprintf } from "@web/core/utils/strings";

// Numbers and dates are excluded: there the comma is part of the value.
const MULTI_VALUE_TYPES = ["char", "html", "many2many", "many2one", "one2many", "text"];

patch(
    ControlPanelModelExtension.prototype,
    "web_search_multi_value.LegacyControlPanelModelExtension",
    {
        /**
         * @override
         * @param {string} property
         */
        get(property, ...args) {
            switch (property) {
                // Hidden filter that looks for each value in all the text fields.
                case "allFieldsFilterId":
                    return this._getAllFieldsFilterId();
                // The values of a facet: `{ label, value, operator, exact }`.
                case "autoCompleteValues": {
                    const [groupId] = args;
                    return this.state.query.filter((queryElem) => queryElem.groupId === groupId);
                }
                // The domain (array) of one value of a filter of type field.
                case "autoCompleteValueDomain": {
                    const [filterId, autocompleteValue] = args;
                    const filter = this.state.filters[filterId];
                    return Domain.prototype.stringToArray(
                        this._getAutoCompletionFilterDomain(filter, [autocompleteValue]),
                        this.env.session.user_context
                    );
                }
            }
            return this._super(...arguments);
        },

        /**
         * Keeps the `exact` flag of the values searched with a leading `=`.
         */
        addAutoCompletionValues({ filterId, label, value, operator, exact }) {
            this._super(...arguments);
            if (exact) {
                const queryElem = this.state.query.find(
                    (elem) =>
                        elem.filterId === filterId && elem.value === value && elem.operator === operator
                );
                queryElem.exact = true;
            }
        },

        /**
         * Same as `addAutoCompletionValues` for several values. Being a single
         * dispatch, the view is only reloaded once.
         *
         * @param {Object[]} autocompleteValues list of `{ filterId, label, value, operator, exact }`
         */
        addMultipleAutoCompletionValues(autocompleteValues) {
            for (const autocompleteValue of autocompleteValues) {
                this.addAutoCompletionValues(autocompleteValue);
            }
        },

        /**
         * The number of values is shown in the title of the filter.
         */
        _getFacets() {
            const facets = this._super(...arguments);
            for (const facet of facets) {
                if (facet.type === "field" && facet.values.length > 1) {
                    facet.title = sprintf(_t("%(title)s (%(count)s values)"), {
                        title: facet.title,
                        count: facet.values.length,
                    });
                }
            }
            return facets;
        },

        _getAutoCompletionFilterDomain(filter, filterQueryElements) {
            if (!filter.allFieldsFilterIds) {
                return this._super(...arguments);
            }
            // Each value is looked for in every field, using what each field defines
            // (its `filter_domain` or operator).
            const domains = filterQueryElements.map(({ value, exact }) =>
                pyUtils.assembleDomains(
                    filter.allFieldsFilterIds.map((id) => {
                        const source = this.state.filters[id];
                        return this._getAutoCompletionFilterDomain(source, [
                            {
                                label: String(value),
                                value,
                                operator: exact ? "=" : source.operator || "ilike",
                            },
                        ]);
                    }),
                    "OR"
                )
            );
            return pyUtils.assembleDomains(domains, "OR");
        },

        /**
         * @private
         * @returns {number|null} the id of the hidden filter that searches in all the
         *      text fields of the search view, created the first time. `null` if the
         *      search view has less than two of them.
         */
        _getAllFieldsFilterId() {
            const existing = Object.values(this.state.filters).find((f) => f.allFieldsFilterIds);
            if (existing) {
                return existing.id;
            }
            const sources = Object.values(this.state.filters).filter(
                (f) =>
                    f.type === "field" &&
                    !f.invisible &&
                    !f.allFieldsFilterIds &&
                    MULTI_VALUE_TYPES.includes(f.fieldType)
            );
            if (sources.length < 2) {
                return null;
            }
            const id = this.state.nextId;
            this._createGroupOfFilters([
                {
                    type: "field",
                    fieldName: sources[0].fieldName,
                    fieldType: "char",
                    description: _t("All fields"),
                    invisible: true,
                    allFieldsFilterIds: sources.map((source) => source.id),
                },
            ]);
            return id;
        },
    }
);
