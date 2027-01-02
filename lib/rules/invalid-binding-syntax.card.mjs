import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'invalid-binding-syntax',
  summary: 'a `{` that starts a binding UI5 cannot parse',
  detail: 'Every property and aggregation attribute goes through UI5\'s binding parser, which reads an unescaped `{` as the start of a binding. A brace that is never closed (`Use { to open`, `{/NAME`) or a binding-info object that is none (`{path: \'/A\', type: }`, a value without quotes, a comma too many) makes the parser throw, and the whole view fails to load — the attribute is not merely left unbound. The finding carries the parser\'s reason. Judged by the same grammar UI5 uses (`BindingParser.complexParser`, `JSTokenizer.parseJS`), syntax only: a path nobody set or a formatter that does not exist is another rule\'s. The render gate reports the same defect as a `render-error`; this rule needs no browser.',
  example: 'view->tag( `Text` )->a( n = `text` v = `{path: \'/AMOUNT\', formatOptions: {decimals: 2}` )   " the outer } is missing',
  remedy: 'view->tag( `Text` )->a( n = `text` v = `{path: \'/AMOUNT\', formatOptions: {decimals: 2}}` )',
});
