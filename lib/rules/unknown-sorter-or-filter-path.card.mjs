import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unknown-sorter-or-filter-path',
  summary: 'a sorter or filter path the rows do not have',
  detail: 'The binding info of an aggregation names a field in its `sorter` or `filters` that the row type does not declare: `sorter: { path: \'Name\' }` over rows whose field is `NAME` - the usual trace of a port, where the original\'s camelCase path was copied and the ABAP model ships upper case. UI5 reads `undefined` there and says nothing: the list stays in model order, no group header appears, and a filter lets no row through, whatever its operator (`NE` included). `unknown-binding-path` judges the binding\'s own path and the template\'s fields and deliberately stops there; this is the same question for the two places it left out. Judged only against a row the class declares, and only a plain field name: an absolute path, a named model and a row of unknown shape are not judged.',
  example: `TYPES: BEGIN OF ty_row, name TYPE string, END OF ty_row.
DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
…
view->ele( \`List\` )->a( n = \`items\` v = |\\{ path: '{ client->_bind_path( t_rows ) }', sorter: \\{ path: 'Name' \\} \\}|
    )->tag( \`StandardListItem\` )->a( n = \`title\` v = \`{NAME}\` )`,
  remedy: `TYPES: BEGIN OF ty_row, name TYPE string, END OF ty_row.
DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
…
view->ele( \`List\` )->a( n = \`items\` v = |\\{ path: '{ client->_bind_path( t_rows ) }', sorter: \\{ path: 'NAME' \\} \\}|
    )->tag( \`StandardListItem\` )->a( n = \`title\` v = \`{NAME}\` )`,
});
