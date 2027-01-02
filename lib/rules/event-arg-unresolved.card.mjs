import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'event-arg-unresolved',
  summary: 'a bare-brace `t_arg` literal (`` `{COL}` ``)',
  detail: 'The runtime writes it into the event handler as it is, and UI5 reads it there as a JavaScript object: `{COL}` has no `:`, the handler throws when the event fires, and the event never reaches the app. Only the browser console says so. Write `` `${COL}` ``. An expression binding is the same mistake, since an argument is an expression already: `` `{= ${COL} + 1 }` `` is written `` `${COL} + 1` ``. A brace that does not close turns the argument into plain text. Not reported: a template that starts with a `{0}` placeholder (that form is quoted), a real object (`` `{ID: ${ID}}` ``), and a wire whose `check_arg_literal` quotes its arguments.',
  example: 'client->_event( val = `PICK` t_arg = VALUE #( ( `{/ID}` ) ) )   " never arrives',
  remedy: 'client->_event( val = `PICK` t_arg = VALUE #( ( `${/ID}` ) ) )   " resolved',
  fixNote: 'The missing `$` is inserted, or the `{= }` around an expression taken off - in a plain literal, and only where UI5 can parse the result; a `|…|` template is left alone.',
});
