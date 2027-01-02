import { defineRule } from '../rule.mjs';
import { bindingInfoObjects } from '../binding-syntax.mjs';
import { caseMatch } from '../suggest.mjs';

/* sap.ui.model.FilterOperator. All of it is in the oldest supported release
 * but NotAny and NotAll (1.139), which only a lambda filter takes and which
 * are known here whatever the floor: this rule is about names. Not
 * lib/frontend-actions.mjs's FILTER_OPERATORS: that is what the framework's
 * binding_call action lets through, this is what a binding info in the view
 * may name. */
const OPERATORS = ['EQ', 'NE', 'LT', 'LE', 'GT', 'GE', 'BT', 'NB', 'Contains', 'NotContains', 'StartsWith', 'NotStartsWith',
  'EndsWith', 'NotEndsWith', 'Any', 'NotAny', 'All', 'NotAll'];

/* What an ABAP developer writes from habit - the select options and the
 * comparison signs. `CP` is Contains only for the `*x*` pattern it mostly
 * carries, so this is for the message, never a fix. */
const MEANT = {
  CP: 'Contains', NP: 'NotContains', CS: 'Contains', NS: 'NotContains', LIKE: 'Contains', '=': 'EQ', '==': 'EQ', '===': 'EQ', EQUALS: 'EQ', EQUAL: 'EQ',
  '<>': 'NE', '!=': 'NE', '!==': 'NE', '<': 'LT', '<=': 'LE', '>': 'GT', '>=': 'GE', BETWEEN: 'BT',
};

/* The single filters of a binding info: one object or a list, and below a
 * multi-filter (`filters`) or a lambda (`condition`) the ones inside it. */
function singleFilters(filters, out = [], depth = 0) {
  for (const x of Array.isArray(filters) ? filters : [filters]) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const inner = x.filters ?? x.condition;
    if (inner && depth < 5) singleFilters(inner, out, depth + 1);
    if (!x.filters) out.push(x);
  }
  return out;
}

function check({ attr, full, guessed = false, member, offset, value, report }) {
  // a value read in part may have lost the operator itself (rule 5)
  if (guessed || member.set !== 'aggregations') return;
  for (const info of bindingInfoObjects(value)) {
    for (const x of singleFilters(info.filters)) {
      // `test: 'fn'` decides on its own and needs no operator
      if (typeof x.path !== 'string' || x.test !== undefined) continue;
      if (x.operator === undefined) {
        // written, under a name UI5 does not read (`option`): ignored-binding-option names it
        if (Object.keys(x).some((k) => /^op/i.test(k))) continue;
        report({ control: full, member: attr, value: x.path, missing: true, offset });
      } else if (typeof x.operator === 'string' && !OPERATORS.includes(x.operator)) {
        const spelt = caseMatch(x.operator, OPERATORS);
        const near = spelt ? null : MEANT[x.operator.toUpperCase()];
        report({
          control: full, member: attr, value: x.operator, context: x.path, allowed: OPERATORS, offset,
          // with its quotes: `eq` alone is a word the ABAP around it may have
          ...(spelt ? { written: `'${x.operator}'`, suggestion: `'${spelt}'` } : {}),
          ...(near ? { near } : {}),
        });
      }
    }
  }
}

export default defineRule({
  id: 'unknown-filter-operator',
  severity: 'warning',
  category: 'bindings',
  scope: 'node',
  fixable: true,
  message: (f) => (f.missing
    ? `${f.control} ${f.member}: the filter on {${f.value}} names no operator — UI5 logs that and lets every row through; add operator: 'EQ' (or another of sap.ui.model.FilterOperator)`
    : `${f.control} ${f.member}: the filter on {${f.context}} has the operator '${f.value}', which sap.ui.model.FilterOperator does not know — UI5 logs that and lets every row through${
      f.suggestion ? ` — did you mean ${f.suggestion}?` : f.near ? ` — use '${f.near}'` : ` (it has ${[].concat(f.allowed).join(', ')})`}`),
  check,
});
