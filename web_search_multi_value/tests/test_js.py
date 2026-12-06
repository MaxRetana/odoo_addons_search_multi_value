# Copyright 2026 MaxRetana
# License LGPL-3.0 or later (https://www.gnu.org/licenses/lgpl).
from odoo.tests import HttpCase, tagged


@tagged("post_install", "-at_install")
class TestWebSearchMultiValueJs(HttpCase):
    def test_qunit_desktop(self):
        self.browser_js(
            "/web/tests?filter=web_search_multi_value&failfast",
            "",
            "",
            login="admin",
            timeout=600,
        )
