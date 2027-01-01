import { defineRule } from '../rule.mjs';
import { brokenExpression } from '../binding-paths.mjs';
import { bindingSyntaxError } from '../binding-syntax.mjs';

function check({ attr, full, guessed = false, member = null, offset, value, report }) {
  /* Two readings, the parser's first. On a property or an aggregation the
   * value goes through UI5's binding parser, and an expression it rejects
   * takes the whole view down - `{= ${/N} === }`, a `?` without its `:`,
   * `==` for `===` - so the finding carries the parser's reason
   * (lib/binding-syntax.mjs follows it token by token). What the parser
   * accepts and the count of braces does not - `{= … }}`, whose last brace
   * UI5 shows as text - is still reported, as it always was: nobody means
   * that. An event or an association is not parsed as a binding at all and
   * keeps the count alone, and so does a value the reconstructor read in
   * part: the piece it left out may be the operand that is missing. */
  const parsed = !guessed && (member?.set === 'properties' || member?.set === 'aggregations');
  const error = parsed ? bindingSyntaxError(value) : null;
  if (error?.expression) {
    report({ control: full, member: attr, value: String(value).slice(0, 80), reason: error.reason, offset });
  } else if (!error && brokenExpression(value)) {
    report({ control: full, member: attr, value: String(value).slice(0, 80), offset });
  }
}

export default defineRule({
  id: 'invalid-expression-binding',
  severity: 'error',
  category: 'structure',
  scope: 'node',
  message: (f) => (f.reason
    ? `${f.control} ${f.member}: UI5 cannot parse the expression binding (${f.reason}) — the view fails to load`
    : `${f.control} ${f.member}: unbalanced braces/parens in the expression binding`),
  check,
});
