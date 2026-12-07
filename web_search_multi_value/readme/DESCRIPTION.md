This module improves the Odoo search bar so that a list of values separated by
commas, such as `name1,name2,name3`, is searched as several values instead of a
single text.

Each value is added to the native filter of the field you choose, joined with
**or**, so the `filter_domain` and operator defined in the search view still
apply. It works in every view with a search bar and needs no configuration.
