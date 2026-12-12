import { defineRule } from '../rule.mjs';
import { bindingPath } from '../binding-paths.mjs';
import { enumTypeLabel, enumValuesOf } from '../ui5-meta.mjs';

function check({ attr, enums, full, initialFields, member, model, offset, value, report }) {
  /* An enum-typed property bound to a root field nothing on the start
   * path gives a value. The first display ships it as "", which is a
   * member of no enum: validateProperty throws and the view is never
   * shown - whether the control is visible or not, since the binding
   * is resolved either way. The root-field twin of
   * enum-field-unset-on-insert, and only for a document the first
   * display shows (initialFields is null for every other one): an
   * event handler that fills the field has run before a popup it
   * opens is built. Read off `model`, the RENDER model, so a field
   * left out under omit_initial - UI5 then keeps the default - is
   * not reported. */
  if (initialFields?.size && member.set === 'properties' && model
      && enumValuesOf(member.decl, enums)) {
    const ip = bindingPath(value);
    const seg = ip && /^\/[A-Z_][A-Z0-9_]*$/.test(ip) ? ip.slice(1) : null;
    if (seg && initialFields.has(seg) && model[seg] === '') {
      report({
        control: full,
        member: attr,
        value: seg,
        memberType: enumTypeLabel(member.decl, enums),
        offset,
      });
    }
  }
}

export default defineRule({
  id: 'enum-bound-to-initial-field',
  severity: 'error',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} ${f.member} binds ${f.value}, which nothing on the start path gives a value — the first display ships it as "", which is no ${f.memberType}, so validateProperty throws and the view never shows; give ${String(f.value).toLowerCase()} a valid start value (VALUE \`…\`, or a seed in check_on_init( ))`,
  check,
});
