import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'ignored-binding-option',
  summary: 'an option in a binding info that UI5 never reads',
  detail: 'A binding info is a plain object: UI5 picks out the keys it knows and never looks at the rest, so a wrong name does nothing and says nothing. Reported are `formatOptions` and `constraints` on a binding without a `type` (they are arguments of the type, so nothing is formatted and nothing checked); a constraint the type does not have (`max` for `maximum`, `maxlength` for `maxLength`) - the input is then accepted whatever it is; an unknown key in a sorter (`desc: true` sorts ascending) or in a filter (`value` for `value1` lets no row through); and a key of the binding info or of the `formatOptions` that is a known one misspelt or written one level too high (`filter: [ … ]`, `sorters`, `formater`, `group: true` beside the sorter). Any other unknown key there is left alone: a control may read a key of its own, and a newer UI5 may know the format option. Constraints and format options are judged for the `sap.ui.model.type` types only, not for the OData ones.',
  example: `DATA quantity TYPE i.
…
view->tag( \`Input\` )->a( n = \`value\` v = |\\{ path: '{ client->_bind_path( quantity ) }', type: 'sap.ui.model.type.Integer', constraints: \\{ max: 100 \\} \\}| )`,
  remedy: `DATA quantity TYPE i.
…
view->tag( \`Input\` )->a( n = \`value\` v = |\\{ path: '{ client->_bind_path( quantity ) }', type: 'sap.ui.model.type.Integer', constraints: \\{ maximum: 100 \\} \\}| )`,
  fixNote: 'Writes the option in UI5\'s letter case (`maxlength` -> `maxLength`) where that is the only difference. Every other name is only given in the message: what was meant is the author\'s to confirm, and `ascending: false` needs its value turned as well.',
});
