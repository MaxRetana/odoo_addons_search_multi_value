======================
Web Search Multi Value
======================

.. |badge1| image:: https://img.shields.io/badge/maturity-Beta-yellow.png
    :alt: Beta
.. |badge2| image:: https://img.shields.io/badge/licence-LGPL--3-blue.png
    :target: https://www.gnu.org/licenses/lgpl-3.0-standalone.html
    :alt: License: LGPL-3

|badge1| |badge2|

This module improves the Odoo search bar so that a list of values, such as
``name1,name2,name3``, is searched as several values instead of a single text.

Each value is added to the native filter of the field you choose, joined with
**or**, so the ``filter_domain`` and operator defined in the search view still
apply. It works in every view with a search bar and needs no configuration.

It also pastes a column copied from a spreadsheet, accepts commas, semicolons
and tabs, lets you ask for an exact match with ``=``, searches numbers, dates and
selections, can look for each value in all the fields at once, and tells you
which values were not found.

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
3. A single filter is created: *Name (3 values): ana or luis or eva*.
4. A message tells how many values were found and lists the ones without any
   record.

Rules:

- Values are separated by a comma, a semicolon or a tab. A column copied from a
  spreadsheet (Excel, Google Sheets) can be pasted as it is: each line becomes
  a value.
- Spaces around each value, empty values and repeated values (ignoring case)
  are discarded.
- Wrap a value in double quotes to keep its separators: ``"Acme, Inc.",Globex``.
- Start a value with ``=`` to look for exactly that text, for example
  ``=ana,luis`` (the second one still matches any text that contains it). It is
  not available in fields whose search view defines a ``filter_domain``, which
  decides how the value is compared.
- Numbers, dates and selection fields are split only by semicolons and tabs,
  because there the comma can be part of the value: ``1;2;3``,
  ``invoice;delivery``.
- When there are several values, the drop-down offers *Search All fields for*,
  which looks for each value in every text field of the search view at once.
- Double click on the values of a filter to take them back to the search bar and
  edit the list.

Known issues / Roadmap
======================

- A line break typed in the search bar is not possible (the browser input
  removes it); use the paste of a spreadsheet column instead.
- The message with the values not found checks up to 50 values, one request
  each, and ignores the filters other than the one just added.
- Expanding a relational field in the drop-down (the arrow) still looks for the
  whole text. Select the field itself to search the values separately.
- Properties of type selection or tags are not split.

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
