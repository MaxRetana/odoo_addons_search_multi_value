# Copyright 2026 MaxRetana
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl).
{
    "name": "Web Search Multi Value",
    "summary": "Search several values at once, paste spreadsheet columns, find what is missing",
    "version": "15.0.1.1.0",
    "category": "Web",
    "website": "https://github.com/MaxRetana/odoo_addons_search_multi_value",
    "author": "MaxRetana",
    "maintainers": ["MaxRetana"],
    "license": "LGPL-3",
    "development_status": "Beta",
    "depends": ["web"],
    "assets": {
        "web.assets_backend": [
            "web_search_multi_value/static/src/search/**/*",
            "web_search_multi_value/static/src/legacy/**/*",
        ],
        "web.qunit_suite_tests": [
            "web_search_multi_value/static/tests/**/*_tests.js",
        ],
    },
}
