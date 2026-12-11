import { defineRule, short } from '../rule.mjs';
import { isBinding } from '../ui5-meta.mjs';

/* A literal id UI5 refuses. ManagedObject throws `"<id>" is not a valid
 * ID.` when an id fails sap.ui.core.ID - /^([A-Za-z_][-A-Za-z0-9_.:]*)$/ in
 * DataType.js, the pattern the snapshot carries under typePatterns - and the
 * view does not load. Inside a view every id is prefixed with the view's own
 * (`__xmlview0--1st`), so only the CHARACTERS are judged here, not the first
 * one: a leading digit, `-`, `.` or `:` is valid there, and the render gate
 * agrees. `id` is a framework attribute for the property walk, so no value
 * rule saw it; the render gate did, as a render-error without a position,
 * and only where the render runtime is installed. Not judged: a binding, a
 * value the reconstructor could not resolve (it is not in the document) or
 * guessed (a LOOP index), and an association target (association-unknown-id
 * matches it against the ids written). */
const ID_CHARS = /^[-A-Za-z0-9_.:]+$/;

function check({ full, node, report }) {
  const idAttr = node.attrs.find(([n]) => n === 'id');
  if (!idAttr || node.guessedAttrs?.has('id')) return;
  const value = String(idAttr[1] ?? '');
  if (isBinding(value) || ID_CHARS.test(value)) return;
  report({ control: full, member: 'id', value, offset: idAttr[2] ?? node.offset });
}

export default defineRule({
  id: 'invalid-id',
  severity: 'error',
  category: 'structure',
  scope: 'node',
  message: (f) => `id="${short(f.value, 60)}" is not a valid UI5 id - ${f.value === '' ? 'it is empty' : 'it holds a character outside A-Z, a-z, 0-9, _, -, . and :'}, so UI5 creates no control for it and the view does not load ("… is not a valid ID.")`,
  check,
});
