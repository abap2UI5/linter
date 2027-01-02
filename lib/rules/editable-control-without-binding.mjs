import { defineRule } from '../rule.mjs';
import { INPUT_FAMILIES, isA, memberOf } from '../ui5-meta.mjs';
import { answeredByGroup, boundOn, switchedOff, wiredOn } from '../input-controls.mjs';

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
    if (answeredByGroup(data, full, ownerControl)) break;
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
