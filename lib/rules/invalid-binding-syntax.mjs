import { defineRule } from '../rule.mjs';
import { bindingSyntaxError } from '../binding-syntax.mjs';

function check({ attr, full, guessed = false, member, offset, value, report }) {
  /* A `{` UI5 reads as the start of a binding and cannot finish reading: a
   * brace that is never closed (`Use { to open`, `{/NAME`), or a
   * binding-info object that is none (`{path: '/A', type: }`, a value
   * without quotes, a comma too many). The binding parser throws, and the
   * view fails to load - nothing is "left unbound". Properties and
   * aggregations only: an event is resolved by another parser, an
   * association is an id. The expression binding is
   * invalid-expression-binding's, and a raw JSON literal
   * json-literal-in-attribute's, each with its own way out. A value the
   * reconstructor read only in part is not judged: what it left out may be
   * the quote or the brace that is missing (rule 5). */
  if (guessed || (member.set !== 'properties' && member.set !== 'aggregations')) return;
  if (/^\{\s*"/.test(String(value))) return;
  const error = bindingSyntaxError(value);
  if (!error || error.expression) return;
  report({ control: full, member: attr, value: String(value).slice(0, 80), reason: error.reason, offset });
}

export default defineRule({
  id: 'invalid-binding-syntax',
  severity: 'error',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} ${f.member}: UI5 reads the { as a binding and cannot parse it (${f.reason}) — the view fails to load; close the binding, or write a brace that is text as \\{`,
  check,
});
