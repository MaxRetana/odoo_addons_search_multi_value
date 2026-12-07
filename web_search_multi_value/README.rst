======================
Web Search Multi Value
======================

.. |badge1| image:: https://img.shields.io/badge/maturity-Beta-yellow.png
    :alt: Beta
.. |badge2| image:: https://img.shields.io/badge/licence-LGPL--3-blue.png
    :target: https://www.gnu.org/licenses/lgpl-3.0-standalone.html
    :alt: License: LGPL-3

|badge1| |badge2|

This module improves the Odoo search bar so that a list of values separated by
commas, such as ``name1,name2,name3``, is searched as several values instead of
a single text.

Each value is added to the native filter of the field you choose, joined with
**or**, so the ``filter_domain`` and operator defined in the search view still
apply. It works in every view with a search bar and needs no configuration.

**Table of contents**

.. contents::
   :local:

Installation
============

Add the folder that contains ``web_search_multi_value`` to your
``addons_path``, update the apps list and install **Web Search Multi Value**.

Usage
=====

1. Type or paste the values in the search bar, for example ``ana,luis,eva``.
2. Choose the field (*Search Name for...*) or just press *Enter*.
3. A single filter is created: *Name: ana or luis or eva*.

Rules:

- Spaces around each value, empty values and repeated values (ignoring case)
  are discarded.
- Wrap a value in double quotes to keep its commas: ``"Acme, Inc.",Globex``.
- Only text and relational fields are split. Numbers and dates keep the native
  behavior, because there the comma is part of the value.

Known issues / Roadmap
======================

- Only the comma is a separator. Pasting a spreadsheet column (one value per
  line) is not supported, as the browser input removes the line breaks.
- Expanding a relational field in the drop-down (the arrow) still looks for the
  whole text. Select the field itself to search the values separately.
- Selection fields and properties of type selection or tags are not split.

Bug Tracker
===========

Bugs are tracked on `GitHub Issues
<https://github.com/MaxRetana/odoo_addons_search_multi_value/issues>`_.

Credits
=======

Authors
-------

* MaxRetana

Contributors
------------

* MaxRetana (https://github.com/MaxRetana)
