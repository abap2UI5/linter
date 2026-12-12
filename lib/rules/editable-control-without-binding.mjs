import { defineRule } from '../rule.mjs';
import { INPUT_FAMILIES, isA, isBinding, memberOf } from '../ui5-meta.mjs';

// a literal `false` on editable or enabled: the control is no input
const switchedOff = (node) => node.attrs.some(([a, v]) => (a === 'editable' || a === 'enabled') && String(v).trim() === 'false');
// one of the properties carries a binding, or a value the reconstructor
// could not resolve - the reconstructor's blind spot is not the author's
const boundOn = (node, props) => props.some((p) => node.unresolvedAttrs?.has(p)
  || node.attrs.some(([a, v]) => a === p && isBinding(v)));
// an event of the control is wired to the backend
const wiredOn = (data, full, node) => node.attrs.some(([a, v]) => String(v).trim().startsWith('.eB(') && memberOf(data, full, a, ['events']));

function check({ data, full, node, ownerControl, report }) {
  /* An input control the user can type into, whose value goes nowhere:
   * its value property is absent or a literal - no `_bind( )` to carry
   * it back - and no event on it makes a roundtrip either. The control
   * renders, accepts input, and the backend never hears of it. A hint:
   * a demo of the control's look is a legitimate shape, and so is one
   * whose value the app never needs. Judged per family through the
   * metadata (an InputBase and its descendants on `value`, a
   * CheckBox on `selected`, a Switch on `state`, a Select on
   * `selectedKey`…); a control disabled or read-only by a literal is
   * not an input and stays out. An unresolved value counts as bound:
   * the reconstructor's blind spot is not the author's. */
  for (const fam of INPUT_FAMILIES) {
    if (!isA(data, full, fam.base)) continue;
    if (switchedOff(node)) break;
    if (boundOn(node, fam.props) || wiredOn(data, full, node)) break;
    /* A RadioButton in a RadioButtonGroup is one option of the GROUP's
     * value: the group carries the choice back through its `selectedIndex`
     * or its `select` event, and binding each button's `selected` beside it
     * is the redundant form (samples-controls: 45 of the 62 grouped buttons
     * reported until 2026-12). So the group answers for its buttons - a
     * group bound, wired or switched off is not reported on them; one with a
     * literal index and no event still is, on every button, as before. */
    const group = ownerControl?.node;
    if (group && isA(data, full, 'sap.m.RadioButton') && isA(data, ownerControl.control, 'sap.m.RadioButtonGroup')
      && (switchedOff(group) || boundOn(group, ['selectedIndex']) || wiredOn(data, ownerControl.control, group))) break;
    /* The member the message tells the user to bind: the first of the
     * family's properties THIS control has. The family's first is not
     * always one - a MultiComboBox is a ComboBoxBase without `selectedKey`,
     * and "bind selectedKey" sent the user straight into unknown-property. */
    const member = fam.props.find((p) => memberOf(data, full, p, ['properties'])) ?? fam.props[0];
    report({ control: full, member, offset: node.offset });
    break;
  }

}

export default defineRule({
  id: 'editable-control-without-binding',
  severity: 'hint',
  category: 'data',
  scope: 'node',
  message: (f) => `${f.control} takes user input, but its ${f.member} is not bound and no event on it reaches the backend — whatever is entered goes nowhere; bind ${f.member} with client->_bind( ) or wire an event`,
  check,
});
