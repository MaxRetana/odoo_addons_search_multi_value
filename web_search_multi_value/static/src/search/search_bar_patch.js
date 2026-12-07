/** @odoo-module **/

import { serializeDate, serializeDateTime } from "@web/core/l10n/dates";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { patch } from "@web/core/utils/patch";
import { useService } from "@web/core/utils/hooks";
import { sprintf } from "@web/core/utils/strings";
import { fuzzyTest } from "@web/core/utils/search";
import { SearchBar } from "@web/search/search_bar/search_bar";
import { MULTI_VALUE_TYPES } from "./search_model_patch";
import { buildReport, findValuesWithoutRecords, REPORT_LIMIT } from "./multi_value_report";
import {
    hasSeparator,
    joinSearchTerms,
    normalizePastedText,
    SEPARATORS,
    splitSearchTerms,
    STRONG_SEPARATORS,
} from "./split_search_terms";

// Types where the comma may be part of the value: only the strong separators split.
const STRICT_TYPES = ["integer", "float", "monetary", "date", "datetime"];
const ALL_FIELDS_ITEM_ID = 100000000;
const LIST_ITEM_ID_BASE = 200000000;

const parsers = registry.category("parsers");

/**
 * Same conversion Odoo does to the text typed in the search bar. Throws if the
 * text is not a valid value for the type.
 */
function parseValue(value, fieldType) {
    const parser = parsers.contains(fieldType) ? parsers.get(fieldType) : (str) => str;
    switch (fieldType) {
        case "date":
            return serializeDate(parser(value, { timezone: false }));
        case "datetime":
            return serializeDateTime(parser(value, { timezone: true }));
        case "many2one":
            return value;
        default:
            return parser(value);
    }
}

patch(SearchBar.prototype, "web_search_multi_value.SearchBar", {
    setup() {
        this._super(...arguments);
        this.notification = useService("notification");
        this.onPaste = (ev) => this.onSearchPaste(ev);
        this.onDblClick = (ev) => this.onFacetValuesDblClick(ev);
    },

    mounted() {
        this._super(...arguments);
        this.inputRef.el.addEventListener("paste", this.onPaste);
        this.el.addEventListener("dblclick", this.onDblClick);
    },

    willUnmount() {
        this._super(...arguments);
        this.inputRef.el.removeEventListener("paste", this.onPaste);
        this.el.removeEventListener("dblclick", this.onDblClick);
    },

    //---------------------------------------------------------------------
    // Items of the drop-down
    //---------------------------------------------------------------------

    async computeState() {
        await this._super(...arguments);
        const query = this.state.query.trim();
        if (!query) {
            return;
        }
        // Odoo only offers a field when the whole text is valid for it: add one
        // item for the fields where the text is a list of numbers, dates or options.
        const itemsBefore = this.items.length;
        for (const searchItem of this.searchItems) {
            const id = LIST_ITEM_ID_BASE + searchItem.id;
            if (
                this.items.some((item) => item.id === id || item.searchItemId === searchItem.id) ||
                !this.isListOfValues(searchItem, query)
            ) {
                continue;
            }
            this.items.push({
                id,
                searchItemDescription: searchItem.description,
                preposition: this.env._t(this.getFieldType(searchItem) === "selection" ? "for" : "at"),
                searchItemId: searchItem.id,
                label: this.state.query,
                operator: searchItem.operator || "=",
                value: query,
            });
        }
        // Offer to look for every value in all the fields at once.
        if (hasSeparator(query) && !this.items.some((item) => item.id === ALL_FIELDS_ITEM_ID)) {
            const searchItemId = this.env.searchModel.getAllFieldsSearchItemId();
            if (searchItemId) {
                this.items.push({
                    id: ALL_FIELDS_ITEM_ID,
                    searchItemDescription: _t("All fields"),
                    preposition: _t("for"),
                    searchItemId,
                    label: this.state.query,
                    operator: "ilike",
                    value: query,
                });
            }
        }
        // `items` is not reactive in Odoo 15: show what has just been added.
        if (this.items.length !== itemsBefore) {
            this.render();
        }
    },

    getFieldType(searchItem) {
        const { type } = this.fields[searchItem.fieldName];
        return type === "reference" ? "char" : type;
    },

    /**
     * Tell if the text is a list that Odoo does not offer by itself: numbers
     * or dates separated by the strong separators, or several selection options.
     */
    isListOfValues(searchItem, query) {
        const fieldType = this.getFieldType(searchItem);
        if (fieldType === "selection") {
            return hasSeparator(query);
        }
        if (!STRICT_TYPES.includes(fieldType) || !hasSeparator(query, STRONG_SEPARATORS)) {
            return false;
        }
        const terms = splitSearchTerms(query, { separators: STRONG_SEPARATORS });
        try {
            return terms.length > 0 && terms.every(({ value }) => parseValue(value, fieldType) !== undefined);
        } catch {
            return false;
        }
    },

    //---------------------------------------------------------------------
    // Several values
    //---------------------------------------------------------------------

    /**
     * What to search when the typed text is a list of values, or `null` to let
     * Odoo do its usual search.
     *
     * @param {Object} item
     * @returns {{ searchItemId: number, values: Object[], notMatching: string[] }|null}
     */
    getMultiValuePlan(item) {
        if (item.isChild || item.unselectable) {
            return null;
        }
        const searchItem = this.env.searchModel.searchItems[item.searchItemId];
        const fieldType = searchItem && this.getFieldType(searchItem);
        const isText = MULTI_VALUE_TYPES.includes(fieldType);
        const isStrict = STRICT_TYPES.includes(fieldType);
        if (!searchItem || !(isText || isStrict || fieldType === "selection")) {
            return null;
        }
        const separators = isStrict ? STRONG_SEPARATORS : SEPARATORS;
        const query = this.state.query;
        // A `filter_domain` decides how the value is compared: no exact match.
        const exactPrefix = !searchItem.filterDomain;
        const startsExact = exactPrefix && /^\s*=/.test(query);
        if (!hasSeparator(query, separators) && !startsExact) {
            return null;
        }
        const terms = splitSearchTerms(query, { separators, exactPrefix });
        if (!terms.length) {
            return null;
        }
        const values = [];
        const notMatching = [];
        if (isText) {
            for (const { value, exact } of terms) {
                values.push({
                    label: exact ? `=${value}` : value,
                    operator: exact ? "=" : item.operator,
                    value,
                    exact,
                });
            }
        } else if (isStrict) {
            for (const { value: term } of terms) {
                try {
                    values.push({
                        label: term,
                        operator: searchItem.operator || "=",
                        value: parseValue(term, fieldType),
                    });
                } catch {
                    return null;
                }
            }
        } else {
            const { selection } = this.fields[searchItem.fieldName];
            for (const { value: term } of terms) {
                const lower = term.toLowerCase();
                const exactMatches = selection.filter(
                    ([key, label]) => String(key) === term || label.toLowerCase() === lower
                );
                const matches = exactMatches.length
                    ? exactMatches
                    : selection.filter(([, label]) => fuzzyTest(lower, label.toLowerCase()));
                if (!matches.length) {
                    notMatching.push(term);
                }
                for (const [value, label] of matches) {
                    values.push({ label, operator: "=", value });
                }
            }
        }
        return { searchItemId: item.searchItemId, values, notMatching };
    },

    selectItem(item) {
        const plan = this.getMultiValuePlan(item);
        if (!plan) {
            return this._super(...arguments);
        }
        if (!plan.values.length) {
            this.notification.add(
                sprintf(_t("No option matches: %(values)s"), { values: plan.notMatching.join(", ") }),
                { type: "warning" }
            );
            return;
        }
        this.env.searchModel.addMultipleAutoCompletionValues(plan.searchItemId, plan.values);
        this.resetState();
        this.reportNotFound(plan);
    },

    /**
     * Tell how many of the searched values exist, and which do not.
     */
    async reportNotFound({ searchItemId, values, notMatching }) {
        let notFound = [];
        if (values.length <= REPORT_LIMIT) {
            try {
                const withoutRecords = await findValuesWithoutRecords(
                    this.orm,
                    this.env.searchModel,
                    searchItemId,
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
        // The notification of Odoo 16 covers the search bar: it must not stay.
        this.notification.add(message, { type });
    },

    //---------------------------------------------------------------------
    // Handlers
    //---------------------------------------------------------------------

    /**
     * A column copied from a spreadsheet becomes a list of values.
     *
     * @param {ClipboardEvent} ev
     */
    onSearchPaste(ev) {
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
    onFacetValuesDblClick(ev) {
        const facetEl = ev.target.closest?.(".o_searchview_facet");
        if (!facetEl || !ev.target.closest(".o_facet_values") || ev.target.closest(".o_facet_remove")) {
            return;
        }
        const { searchModel } = this.env;
        const index = [...this.el.querySelectorAll(".o_searchview_facet")].indexOf(facetEl);
        const facet = searchModel.facets[index];
        if (facet?.type !== "field") {
            return;
        }
        const terms = searchModel.query
            .filter(
                (queryElem) =>
                    queryElem.autocompleteValue &&
                    searchModel.searchItems[queryElem.searchItemId].groupId === facet.groupId
            )
            .map(({ autocompleteValue: { label, exact } }) => ({
                value: exact ? label.slice(1) : label,
                exact,
            }));
        searchModel.deactivateGroup(facet.groupId);
        const query = joinSearchTerms(terms);
        this.computeState({ query, expanded: [], focusedIndex: 0, subItems: [] });
        this.inputRef.el.focus();
    },
});
