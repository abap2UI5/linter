import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'non-table-bound-to-aggregation',
  summary: 'a single value or a flat structure bound to an aggregation',
  detail: 'A list binding needs a table. Bound to a number or a flag, the aggregation stays empty; bound to a string, UI5 creates one child per CHARACTER, and bound to a structure one child per FIELD — each of them without data, since the template\'s paths resolve against a single value. Nothing throws and nothing is logged. The mirror of `collection-bound-to-property`, and as careful: judged only when the declaration says so — a field declared with a built-in type, or a structure whose every field is one. A structure with a table or a structure in it (the root of a tree binding, a map of rows), a type the sources do not show, an undeclared variable and a named model are not judged. Only an aggregation that takes many children is a list binding; a `tooltip="{NAME}"` is a property binding.',
  example: `DATA name   TYPE string.
DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
…
view->ele( \`List\` )->a( n = \`items\` v = client->_bind( name ) )`,
  remedy: `DATA name   TYPE string.
DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
…
view->ele( \`List\` )->a( n = \`items\` v = client->_bind( t_rows ) )`,
});
