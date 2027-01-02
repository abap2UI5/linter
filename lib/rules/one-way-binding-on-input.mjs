import { defineRule } from '../rule.mjs';
import { INPUT_FAMILIES, isA, isBinding } from '../ui5-meta.mjs';
import { answeredByGroup, switchedOff, wiredOn } from '../input-controls.mjs';
import { oneWayReason } from '../binding-syntax.mjs';

const WHAT = {
  expression: 'an expression binding',
  composite: 'text put together around a binding',
  formatter: 'a binding with a formatter',
};

function check({ data, full, node, offset = node.offset, ownerControl, report }) {
  /* An input control whose value IS bound - in a form UI5 never writes back
   * through. The value shows, the user changes it, and the model (so the
   * ABAP attribute, on the next roundtrip) keeps the old one. Judged by the
   * families editable-control-without-binding knows, and only when nothing
   * else carries the input: no second value property with a binding that
   * writes, no event to the backend, no unresolved attribute that may be
   * either. */
  const fam = INPUT_FAMILIES.find((x) => isA(data, full, x.base));
  if (!fam || switchedOff(node) || node.unresolvedAttrs?.size) return;
  const bound = node.attrs.filter(([a, v]) => fam.props.includes(a) && isBinding(v));
  if (!bound.length || bound.some(([a]) => node.guessedAttrs?.has(a))) return;
  const judged = bound.map(([attr, value, at]) => ({ attr, at, why: oneWayReason(value) }));
  if (judged.some((x) => !x.why)) return;
  if (wiredOn(data, full, node) || answeredByGroup(data, full, ownerControl)) return;
  const [{ attr, at, why }] = judged;
  report({ control: full, member: attr, why, offset: at ?? offset });
}

export default defineRule({
  id: 'one-way-binding-on-input',
  severity: 'warning',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} takes user input, but its ${f.member} is ${WHAT[f.why]}, which UI5 reads one way only — what the user enters never reaches the model; bind the plain variable with client->_bind( ), or set editable / enabled to false`,
  check,
});
