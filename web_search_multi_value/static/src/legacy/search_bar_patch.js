/** @odoo-module **/

import SearchBar from "web.SearchBar";
import { _t } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { sprintf } from "@web/core/utils/strings";
import { fuzzyTest } from "@web/core/utils/search";
import { buildReport, findValuesWithoutRecordsBy, REPORT_LIMIT } from "../search/multi_value_report";
import {
    hasSeparator,
    joinSearchTerms,
    normalizePastedText,
    SEPARATORS,
    splitSearchTerms,
    STRONG_SEPARATORS,
} from "../search/split_search_terms";

// Numbers and dates are excluded: there the comma is part of the value.
const MULTI_VALUE_TYPES = ["char", "html", "many2many", "many2one", "one2many", "text"];
// Types where the comma may be part of the value: only the strong separators split.
const STRICT_TYPES = ["integer", "float", "monetary", "date", "datetime"];
const ALL_FIELDS_SOURCE_ID = 100000000;
const LIST_SOURCE_ID_BASE = 200000000;

/**
 * In Odoo 15 the list, kanban and form views still use the legacy search bar.
 * The `@web/search` one (patched in `../search`) only serves graph and pivot.
 */
patch(SearchBar.prototype, "web_search_multi_value.LegacySearchBar", {
    mounted() {
        this._super(...arguments);
        this._onPaste = (ev) => this._onSearchPaste(ev);
        this._onDblClick = (ev) => this._onFacetValuesDblClick(ev);
        this.inputRef.el.addEventListener("paste", this._onPaste);
        this.el.addEventListener("dblclick", this._onDblClick);
    },

    willUnmount() {
        this._super(...arguments);
        this.inputRef.el.removeEventListener("paste", this._onPaste);
        this.el.removeEventListener("dblclick", this._onDblClick);
    },

    //---------------------------------------------------------------------
    // Sources of the drop-down
    //---------------------------------------------------------------------

    _filterSources() {
        const sources = this._super(...arguments);
        const query = this.state.inputValue.trim();
        if (!query) {
            return sources;
        }
        // Odoo only offers a field when the whole text is valid for it: add one source
        // for the fields where the text is a list of numbers, dates or options.
        for (const source of this.autoCompleteSources) {
            if (
                !sources.some((src) => src === source || src.parent === source) &&
                this._isListOfValues(source, query)
            ) {
                sources.push({
                    active: true,
                    description: source.description,
                    filterId: source.filterId,
                    filterOperator: source.filterOperator,
                    id: LIST_SOURCE_ID_BASE + source.id,
                    isList: true,
                    operator: source.operator,
                    parent: false,
                    selection: undefined,
                    options: source.selection,
                    type: source.type,
                });
            }
        }
        // Offer to look for every value in all the fields at once.
        if (hasSeparator(query)) {
            const filterId = this.model.get("allFieldsFilterId");
            if (filterId) {
                sources.push({
                    active: true,
                    description: _t("All fields"),
                    filterId,
                    id: ALL_FIELDS_SOURCE_ID,
                    operator: "ilike",
                    parent: false,
                    type: "char",
                });
            }
        }
        return sources;
    },

    /**
     * Tell if the text is a list that Odoo does not offer by itself: numbers
     * or dates separated by the strong separators, or several selection options.
     */
    _isListOfValues(source, query) {
        if (source.type === "selection") {
            return hasSeparator(query);
        }
        if (!STRICT_TYPES.includes(source.type) || !hasSeparator(query, STRONG_SEPARATORS)) {
            return false;
        }
        const terms = splitSearchTerms(query, { separators: STRONG_SEPARATORS });
        return terms.length > 0 && terms.every(({ value }) => this._validateSource(value, source));
    },

    //---------------------------------------------------------------------
    // Several values
    //---------------------------------------------------------------------

    /**
     * What to search when the typed text is a list of values, or `null` to let
     * Odoo do its usual search.
     *
     * @param {Object} source
     * @returns {{ values: Object[], notMatching: string[], filterId: number }|null}
     */
    _getMultiValuePlan(source) {
        // Child sources are precise records picked by the user (they carry a value).
        if (!source.active || source.parent || "value" in source) {
            return null;
        }
        const { type } = source;
        const isText = MULTI_VALUE_TYPES.includes(type);
        const isStrict = STRICT_TYPES.includes(type);
        if (!(isText || isStrict || (type === "selection" && source.isList))) {
            return null;
        }
        const [filter] = this.model.get("filters", (f) => f.id === source.filterId);
        const separators = isStrict ? STRONG_SEPARATORS : SEPARATORS;
        const query = this.state.inputValue;
        // A `filter_domain` decides how the value is compared: no exact match.
        const exactPrefix = !(filter && filter.filterDomain);
        const startsExact = exactPrefix && /^\s*=/.test(query);
        if (!hasSeparator(query, separators) && !startsExact) {
            return null;
        }
        const terms = splitSearchTerms(query, { separators, exactPrefix });
        if (!terms.length) {
            return null;
        }
        const operator = source.filterOperator || source.operator;
        const values = [];
        const notMatching = [];
        if (isText) {
            for (const { value, exact } of terms) {
                values.push({
                    filterId: source.filterId,
                    label: exact ? `=${value}` : value,
                    operator: exact ? "=" : operator,
                    value: this._parseWithSource(value, source),
                    exact,
                });
            }
        } else if (isStrict) {
            for (const { value: term } of terms) {
                try {
                    values.push({
                        filterId: source.filterId,
                        label: term,
                        operator,
                        value: this._parseWithSource(term, source),
                    });
                } catch {
                    return null;
                }
            }
        } else {
            for (const { value: term } of terms) {
                const lower = term.toLowerCase();
                const exactMatches = source.options.filter(
                    ([key, label]) => String(key) === term || label.toLowerCase() === lower
                );
                const matches = exactMatches.length
                    ? exactMatches
                    : source.options.filter(([, label]) => fuzzyTest(lower, label.toLowerCase()));
                if (!matches.length) {
                    notMatching.push(term);
                }
                for (const [value, label] of matches) {
                    values.push({ filterId: source.filterId, label, operator: "=", value });
                }
            }
        }
        return { filterId: source.filterId, values, notMatching };
    },

    _selectSource(source) {
        const plan = this._getMultiValuePlan(source);
        if (!plan) {
            return this._super(...arguments);
        }
        if (!plan.values.length) {
            this.env.services.notification.notify({
                message: sprintf(_t("No option matches: %(values)s"), {
                    values: plan.notMatching.join(", "),
                }),
                type: "warning",
            });
            return;
        }
        this.model.dispatch("addMultipleAutoCompletionValues", plan.values);
        this._closeAutoComplete();
        this._reportNotFound(plan);
    },

    /**
     * Tell how many of the searched values exist, and which do not. The records
     * counted are all the ones of the model: the action domain is not taken in
     * account here.
     */
    async _reportNotFound({ filterId, values, notMatching }) {
        let notFound = [];
        if (values.length <= REPORT_LIMIT) {
            try {
                const withoutRecords = await findValuesWithoutRecordsBy(
                    (autocompleteValue) =>
                        this.rpc({
                            model: this.env.searchModel.config.modelName,
                            method: "search_count",
                            args: [
                                this.model.get("autoCompleteValueDomain", filterId, autocompleteValue),
                            ],
                            kwargs: { context: this.env.session.user_context },
                        }),
                    values
                );
                notFound = withoutRecords.map(({ label }) => label);
            } catch {
                // The report is only informative: the search itself has been done.
                return;
            }
        } else if (!notMatching.length) {
            // Too many values to check them one by one.
            return;
        }
        const labels = values.map(({ label }) => label).concat(notMatching);
        const { message, type } = buildReport(labels, notFound.concat(notMatching));
        this.env.services.notification.notify({ message, type });
    },

    //---------------------------------------------------------------------
    // Handlers
    //---------------------------------------------------------------------

    /**
     * A column copied from a spreadsheet becomes a list of values.
     *
     * @param {ClipboardEvent} ev
     */
    _onSearchPaste(ev) {
        const text = normalizePastedText(ev.clipboardData?.getData("text/plain") ?? "");
        if (text === null) {
            return;
        }
        ev.preventDefault();
        const input = ev.target;
        input.setRangeText(text, input.selectionStart, input.selectionEnd, "end");
        input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));
    },

    /**
     * Double click on the values of a filter: take them back to the search
     * input to edit the list.
     *
     * @param {MouseEvent} ev
     */
    _onFacetValuesDblClick(ev) {
        const facetEl = ev.target.closest?.(".o_searchview_facet");
        if (!facetEl || !ev.target.closest(".o_facet_values") || ev.target.closest(".o_facet_remove")) {
            return;
        }
        const index = [...this.el.querySelectorAll(".o_searchview_facet")].indexOf(facetEl);
        const facet = this.model.get("facets")[index];
        if (!facet || facet.type !== "field") {
            return;
        }
        const terms = this.model
            .get("autoCompleteValues", facet.groupId)
            .map(({ label, exact }) => ({ value: exact ? label.slice(1) : label, exact }));
        this.model.dispatch("deactivateGroup", facet.groupId);
        const query = joinSearchTerms(terms);
        this.state.inputValue = query;
        this.inputRef.el.value = query;
        this.state.sources = this._filterSources(query.toLowerCase());
        this.inputRef.el.focus();
    },
});
