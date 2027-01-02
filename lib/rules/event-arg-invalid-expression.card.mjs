import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'event-arg-invalid-expression',
  summary: 'an event argument UI5 cannot evaluate (`?.`, `$source.…`, `Math.…`)',
  detail: 'An argument that opens with `$` is written into the event handler as it is, and UI5 reads the **whole** handler when the event fires. Its expression syntax is a subset of JavaScript: no `?.`, no `??`, no `==` or `!=` (only `===` and `!==`), no `new`, no regular expression. What it cannot parse throws in the browser console, and the event never reaches the app. A name it does not know is quieter still: an event handler knows `$event`, `$controller` and `${…}`, and **not** the globals an expression binding has (`Math`, `JSON`, `parseInt`, `String`), nor `window` or `sap`. Reading from one of them fails inside the handler, UI5 writes a warning to its log and drops the event. `$source` and `$parameters` are model names, so they work inside `${…}` only: `$source.getId()` loses the event, and `$event>sId` is the comparison "greater than", which arrives empty. Judged for the literal arguments of `_event( )` (`arg`, `t_arg`, `prevent_default_expr`) and of a `follow_up_action( )` written into a view attribute; not where `check_arg_literal` quotes the arguments, nor for a name a `core:require` in the class brings in.',
  example: 'client->_event( val = `PICK` arg = `$source.getValue()` )   " never arrives',
  remedy: 'client->_event( val = `PICK` arg = `$event.getSource().getValue()` )',
  fixNote: '`$source>/x` and `$parameters>/x` get their `${ }`; `$source.` becomes `$event.getSource().`, `$parameters.` becomes `$event.getParameters().`, `$event>sId` becomes `$event.getId()`, a `$Event` its lower case. Only in a plain literal, and only where the argument is right afterwards; anything else is reported without a fix.',
});
