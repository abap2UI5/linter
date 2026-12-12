import { defineRule, short } from '../rule.mjs';
import { isBinding } from '../ui5-meta.mjs';

/* Called for an attribute that names an AGGREGATION of the control. What
 * XMLTemplateProcessor does with such an attribute (createRegularControls,
 * the same branches in 1.71 and in 1.154):
 *
 *   - a 0..1 aggregation WITH `altTypes` (Element.tooltip, Form.title,
 *     ui5.table.Column.label) parses the value as that scalar type - fine;
 *   - a 0..n aggregation takes the value as a BindingInfo - a binding is a
 *     bound aggregation and fine; anything else is `Log.error( "aggregations
 *     with cardinality 0..n only allow binding paths …" )` (1.71) or
 *     `future.errorThrows( … "non valid BindingInfo" )` (1.154), and the value
 *     is dropped;
 *   - a 0..1 aggregation WITHOUT `altTypes` falls through to the last branch,
 *     `assert( sName === 'xmlns', "encountered unknown setting …" )` (1.71) or
 *     `future.assertThrows( … )` (1.154): the value is dropped whatever it is,
 *     a binding included - XMLTemplateProcessor never hands it to the control.
 *
 * In every dropped case the view loads and the slot stays empty (the
 * consumer app's tables had no column headers), and under UI5's future flag
 * the view is rejected - the reason this is an error, as unknown-property is.
 * A property of the same name never gets here: memberOf( ) looks at the
 * properties first, and UI5 refuses a class whose property and aggregation
 * share a name. */
function check({ attr, full, member, unresolved, offset, value, report }) {
  if (member.set !== 'aggregations' || member.decl?.altTypes?.length) return;
  const single = member.decl?.multiple === false;
  if (unresolved) {
    // the value is unknown - only a 0..1 slot drops every value alike
    if (single) report({ control: full, member: attr, single, offset });
    return;
  }
  if (!single && isBinding(value)) return;
  report({ control: full, member: attr, value: String(value).slice(0, 60), single, offset });
}

export default defineRule({
  id: 'aggregation-as-attribute',
  severity: 'error',
  category: 'metadata',
  scope: 'node',
  message: (f) => {
    const written = f.value === undefined ? `${f.member}="…"` : `${f.member}="${short(f.value, 40)}"`;
    return f.single
      ? `${f.control} ${f.member} is an aggregation, not a property — XML drops ${written} (an "unknown setting" assertion; UI5's future mode rejects the view) and the slot stays empty: put a control into <${f.member}>`
      : `${f.control} ${f.member} is a 0..n aggregation — as an attribute it takes a binding only, so XML drops ${written} with an error and nothing renders: bind it ({/rows}) or put controls into <${f.member}>`;
  },
  check,
});
