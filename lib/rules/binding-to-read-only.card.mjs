import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'binding-to-read-only',
  summary: 'an editable property (`value`, `selected`, `selectedKey`, `state`, …) bound to a `READ-ONLY` attribute',
  detail: '`READ-ONLY` lets every other class read the attribute and only its own class write it. The framework is another class: it writes what the user entered back through a dynamic `ASSIGN`, and for a `READ-ONLY` attribute that is a write-protected data object. On a system with abap2UI5 from #3129 on the edit is skipped and traced - the user types, the roundtrip runs, the attribute keeps its old value; before that it was the runtime error `MOVE_TO_LIT_NOTALLOWED_NODATA`. The transpiled runtime (`npm run unit`, the node backend) knows no write protection and takes the edit, so the app is green wherever it is tried without a system. Judged are the properties a control changes when the user acts on it - `value` of an input, `selected` of a CheckBox, `state` of a Switch, `pressed` of a ToggleButton, `selectedKey` of a Select, … -, also for a component of a `READ-ONLY` structure. A display property (`text`, `visible`, `enabled`) bound to a `READ-ONLY` attribute is right and not reported, nor is a control with a literal `editable` or `enabled` "false", an attribute behind a data reference, or one this source does not declare.',
  example: `DATA mv_name TYPE string READ-ONLY.
…
)->tag( \`Input\` )->a( n = \`value\` v = client->_bind( mv_name ) )`,
  remedy: `DATA mv_name TYPE string.
…
)->tag( \`Input\` )->a( n = \`value\` v = client->_bind( mv_name ) )`,
});
