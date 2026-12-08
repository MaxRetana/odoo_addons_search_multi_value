/** @odoo-module **/

import { Domain } from "@web/core/domain";
import { _t } from "@web/core/l10n/translation";
import { sprintf } from "@web/core/utils/strings";

// One request per value: past this many values the check is skipped.
export const REPORT_LIMIT = 50;

/**
 * Tell which of the values do not match any record. The records are the ones
 * the view starts from (its action domain), not the other active filters.
 *
 * @param {Object} orm
 * @param {Object} searchModel
 * @param {number} searchItemId
 * @param {Object[]} autocompleteValues
 * @returns {Promise<Object[]>} the autocomplete values without any record
 */
export async function findValuesWithoutRecords(orm, searchModel, searchItemId, autocompleteValues) {
    const searchItem = searchModel.searchItems[searchItemId];
    const evalContext = searchModel.domainEvalContext || searchModel.globalContext;
    const counts = await Promise.all(
        autocompleteValues.map((autocompleteValue) => {
            const domain = Domain.and([
                searchModel.globalDomain,
                searchModel._getFieldDomain(searchItem, [autocompleteValue]),
            ]).toList(evalContext);
            return orm.silent.searchCount(searchModel.resModel, domain, {
                limit: 1,
                context: searchModel.globalContext,
            });
        }),
    );
    return autocompleteValues.filter((_, index) => !counts[index]);
}

/**
 * @param {string[]} labels all the values that were searched
 * @param {string[]} notFound the ones without any record
 * @returns {{ message: string, type: "success"|"warning" }}
 */
export function buildReport(labels, notFound) {
    if (!notFound.length) {
        return {
            message: sprintf(_t("All %(total)s values were found."), { total: labels.length }),
            type: "success",
        };
    }
    return {
        message: sprintf(_t("%(found)s of %(total)s values found. Not found: %(missing)s"), {
            found: labels.length - notFound.length,
            total: labels.length,
            missing: notFound.join(", "),
        }),
        type: "warning",
    };
}
