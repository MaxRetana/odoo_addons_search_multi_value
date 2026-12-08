1. Type or paste the values in the search bar, for example `ana,luis,eva`.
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
- Wrap a value in double quotes to keep its separators: `"Acme, Inc.",Globex`.
- Start a value with `=` to look for exactly that text, for example
  `=ana,luis` (the second one still matches any text that contains it). It is
  not available in fields whose search view defines a `filter_domain`, which
  decides how the value is compared.
- Numbers, dates and selection fields are split only by semicolons and tabs,
  because there the comma can be part of the value: `1;2;3`,
  `invoice;delivery`.
- When there are several values, the drop-down offers *Search All fields for*,
  which looks for each value in every text field of the search view at once.
- Double click on the values of a filter to take them back to the search bar and
  edit the list.
