This module improves the Odoo search bar so that a list of values, such as
`name1,name2,name3`, is searched as several values instead of a single text.

Each value is added to the native filter of the field you choose, joined with
**or**, so the `filter_domain` and operator defined in the search view still
apply. It works in every view with a search bar and needs no configuration.

It also pastes a column copied from a spreadsheet, accepts commas, semicolons
and tabs, lets you ask for an exact match with `=`, searches numbers, dates and
selections, can look for each value in all the fields at once, and tells you
which values were not found.
