import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unknown-filter-operator',
  summary: 'a filter whose operator UI5 does not know',
  detail: 'A filter in the binding info of an aggregation names an operator that is not in `sap.ui.model.FilterOperator`, or none at all. UI5 writes a line to the console and puts a filter in its place that lets every row through - so the list looks right until somebody counts. The usual cases are the ABAP select options `CP` and `NP` (a UI5 `Contains` takes the bare text, without the `*`), a comparison sign (`=`), and `eq` in lower case: the names are case-sensitive. Filters inside a multi-filter are judged too. Not judged: a filter with a `test` function, and an operator the linter cannot read.',
  example: `TYPES: BEGIN OF ty_row, name TYPE string, END OF ty_row.
DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
…
view->ele( \`List\` )->a( n = \`items\` v = |\\{ path: '{ client->_bind_path( t_rows ) }', filters: [\\{ path: 'NAME', operator: 'CP', value1: 'A*' \\}] \\}|
    )->tag( \`StandardListItem\` )->a( n = \`title\` v = \`{NAME}\` )`,
  remedy: `TYPES: BEGIN OF ty_row, name TYPE string, END OF ty_row.
DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
…
view->ele( \`List\` )->a( n = \`items\` v = |\\{ path: '{ client->_bind_path( t_rows ) }', filters: [\\{ path: 'NAME', operator: 'StartsWith', value1: 'A' \\}] \\}|
    )->tag( \`StandardListItem\` )->a( n = \`title\` v = \`{NAME}\` )`,
  fixNote: 'Writes the operator in UI5\'s letter case (`eq` -> `EQ`) where that is the only difference. An ABAP select option or a comparison sign is named in the message and left to the author - `CP` can be Contains, StartsWith or EndsWith, and its value changes with it.',
});
