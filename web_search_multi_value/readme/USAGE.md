1. Type or paste the values in the search bar, for example `ana,luis,eva`.
2. Choose the field (*Search Name for...*) or just press *Enter*.
3. A single filter is created: *Name: ana or luis or eva*.

Rules:

- Spaces around each value, empty values and repeated values (ignoring case)
  are discarded.
- Wrap a value in double quotes to keep its commas: `"Acme, Inc.",Globex`.
- Only text and relational fields are split. Numbers and dates keep the native
  behavior, because there the comma is part of the value.
