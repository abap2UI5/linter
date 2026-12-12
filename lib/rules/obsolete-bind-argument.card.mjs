import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'obsolete-bind-argument',
  summary: '`_bind( view = … )`',
  detail: 'An argument the binder ACCEPTED long after it stopped meaning anything. `view` is "inactive, not passed on internally": a call scoping a binding to `cs_view-popup` reads as if the binding belonged to that slot, and nothing reads the value at all — so it is dead weight that documents a behaviour the framework does not have. `custom_mapper` and `custom_filter`, the pair this rule reported as well, were removed from `_bind( )` in abap2UI5 1.152.0; `removed-api` reports a call that still passes one. **Removed since.** abap2UI5 has removed the `view` parameter of `_bind( )` - the message names the release, read from the documentation\'s deprecations data. From that release on the class does not activate, so the finding is an **error**; unset, `abap2ui5` means abap2UI5 from main, where it is gone. Where `abap2ui5` in the config names an older release the name still exists, and the finding is a warning: an inactive argument.',
  example: 'a( n = `value` v = client->_bind( val = name view = client->cs_view-popup ) )',
  remedy: 'a( n = `value` v = client->_bind( name ) )',
  fixNote: 'The inactive `view` argument is deleted, together with the spaces behind it; a value carrying parentheses is an expression whose end this pass does not measure and is reported without a fix.',
});
