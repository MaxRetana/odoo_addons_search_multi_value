import { useEffect } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { useService } from "@web/core/utils/hooks";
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

patch(SearchBar.prototype, {
    setup() {
        super.setup(...arguments);
        this.notification = useService("notification");
        useEffect(
            (input) => {
                const onPaste = (ev) => this.onSearchPaste(ev);
                input?.addEventListener("paste", onPaste);
                return () => input?.removeEventListener("paste", onPaste);
            },
            () => [this.inputRef.el],
        );
        useEffect(
            (root) => {
                const onDblClick = (ev) => this.onFacetValuesDblClick(ev);
                root?.addEventListener("dblclick", onDblClick);
                return () => root?.removeEventListener("dblclick", onDblClick);
            },
            () => [this.root.el],
        );
    },

    //---------------------------------------------------------------------
    // Items of the drop-down
    //---------------------------------------------------------------------

    async computeState() {
        await super.computeState(...arguments);
        // Offer to look for every value in all the fields at once.
        const query = this.state.query.trim();
        if (
            this.items.length &&
            hasSeparator(query) &&
            !this.items.some((item) => item.id === ALL_FIELDS_ITEM_ID)
        ) {
            const searchItemId = this.env.searchModel.getAllFieldsSearchItemId();
            if (searchItemId) {
                this.items.splice(this.items.length - 1, 0, {
                    id: ALL_FIELDS_ITEM_ID,
                    fieldType: "char",
                    searchItemDescription: _t("All fields"),
                    preposition: _t("for"),
                    searchItemId,
                    label: this.state.query,
                    operator: "ilike",
                    value: query,
                });
            }
        }
    },

    getItems(searchItem, trimmedQuery) {
        const items = super.getItems(...arguments);
        const fieldType = this.getFieldType(searchItem);
        if (!items.length && fieldType === "selection" && hasSeparator(trimmedQuery)) {
            // Odoo 18 only offers the options that match the whole text: a list
            // of options gets one item that stands for all of them.
            return [
                {
                    id: LIST_ITEM_ID_BASE + searchItem.id,
                    fieldType,
                    searchItemDescription: searchItem.description,
                    preposition: this.getPreposition(searchItem),
                    searchItemId: searchItem.id,
                    label: this.state.query,
                    operator: "=",
                    value: trimmedQuery,
                },
            ];
        }
        if (items.length || !STRICT_TYPES.includes(fieldType)) {
            return items;
        }
        // The text is not a number or a date: it can be a list of them.
        const terms = splitSearchTerms(trimmedQuery, { separators: STRONG_SEPARATORS });
        const parsed = terms.map((term) => super.getItems(searchItem, term.value)[0]);
        if (!parsed.length || !parsed.every(Boolean)) {
            return items;
        }
        return [{ ...parsed[0], label: this.state.query }];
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
        if (item.isAddCustomFilterButton || item.isChild || item.unselectable) {
            return null;
        }
        const searchItem = this.getSearchItem(item.searchItemId);
        // The items of Odoo 18 do not carry the type of the field.
        const fieldType = item.fieldType ?? (searchItem && this.getFieldType(searchItem));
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
                const [parsed] = super.getItems(searchItem, term);
                if (!parsed) {
                    return null;
                }
                values.push({ label: term, operator: parsed.operator, value: parsed.value });
            }
        } else {
            const { selection } = this.fields[searchItem.fieldName];
            for (const { value: term } of terms) {
                const lower = term.toLowerCase();
                const exactMatches = selection.filter(
                    ([key, label]) => String(key) === term || label.toLowerCase() === lower,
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
            return super.selectItem(...arguments);
        }
        if (!plan.values.length) {
            this.notification.add(
                _t("No option matches: %(values)s", { values: plan.notMatching.join(", ") }),
                { type: "warning" },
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
                    values,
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
        this.notification.add(message, { type, sticky: type === "warning" });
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
        if (!facetEl || !ev.target.closest(".o_facet_values") || ev.target.closest("button")) {
            return;
        }
        const { searchModel } = this.env;
        const index = [...this.root.el.querySelectorAll(".o_searchview_facet")].indexOf(facetEl);
        const facet = searchModel.facets[index];
        if (facet?.type !== "field") {
            return;
        }
        const terms = searchModel.query
            .filter(
                (queryElem) =>
                    queryElem.autocompleteValue &&
                    searchModel.searchItems[queryElem.searchItemId].groupId === facet.groupId,
            )
            .map(({ autocompleteValue: { label, exact } }) => ({
                value: exact ? label.slice(1) : label,
                exact,
            }));
        searchModel.deactivateGroup(facet.groupId);
        const query = joinSearchTerms(terms);
        this.computeState({ query, expanded: [], subItems: [] });
        this.inputRef.el.focus();
    },
});
