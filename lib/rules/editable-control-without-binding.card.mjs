import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'editable-control-without-binding',
  summary: 'an input the user can type into, whose value goes nowhere',
  detail: 'An Input, TextArea, CheckBox, Switch, Select, DatePicker, Slider, RatingIndicator or any of their kin whose value property is absent or a literal — no `client->_bind( )` to carry it back — and that has no event wired either. It renders, it accepts input, and the backend never hears of it. Judged per family through the metadata (an InputBase on `value`, a CheckBox on `selected`, a Switch on `state`, a Select on `selectedKey`, …), and the property the message names is the first of its family the control has (a MultiComboBox on `selectedKeys`); a control disabled or read-only by a literal is not an input and stays out, and a value the reconstructor could not resolve counts as bound. A RadioButton inside a RadioButtonGroup is one option of the group\'s value, so the group answers for it: a group whose `selectedIndex` is bound or whose `select` is wired carries the choice back, and its buttons are not reported; a group with a literal index and no event still is, on each button. A hint: a demo of the control\'s look, or a value the app never needs, are legitimate shapes.',
  example: 'view->tag( `Input` )->a( n = `placeholder` v = `type here` )   " nothing reads it',
  remedy: `DATA name TYPE string.
view->tag( \`Input\` )->a( n = \`placeholder\` v = \`type here\` )->a( n = \`value\` v = client->_bind( name ) )`,
});
