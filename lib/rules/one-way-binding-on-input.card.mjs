import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'one-way-binding-on-input',
  summary: 'an input control bound in a form UI5 never writes back',
  detail: 'The value property of an input control carries an expression binding (`{= … }`), text around a binding (`EUR {/PRICE}`) or a binding with a `formatter`. UI5 switches each of them to one-way: the value is shown, the user changes it, and the ABAP attribute keeps the old one — without an error. The usual case is a CheckBox with `selected = {= ${/STATUS} === \'X\' }`. Not judged: a control switched off by a literal `editable` or `enabled` = `false`, one with an event to the backend (the handler can take the value from the event), one whose second value property is bound plainly, a button of a RadioButtonGroup that carries the choice itself, and a binding with `mode: \'OneWay\'`, where the author says so. A `parts` list without a formatter is two-way and fine.',
  example: `DATA status TYPE string.
…
view->tag( \`CheckBox\` )->a( n = \`selected\` v = |\\{= $\{ client->_bind( status ) } === 'X' \\}| )`,
  remedy: `DATA is_active TYPE abap_bool.
…
view->tag( \`CheckBox\` )->a( n = \`selected\` v = client->_bind( is_active ) )`,
});
