import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'obsolete-binder',
  summary: '`client->_bind_edit( )` — superseded by `client->_bind( )`',
  detail: '`_bind` is two-way as well, and `_bind_edit` is a pure alias for it. A call passing `custom_mapper_back` or `custom_filter_back` used to be exempt, because `_bind` has no such parameters — that exemption is gone with the parameters\' meaning: they are still accepted for source compatibility but no longer evaluated, per-direction mapping does not exist any more. Such a call is reported like every other, but without the autofix: the arguments have to go with the rename, and dropping an argument is not a rename. **Removed since.** abap2UI5 has removed `_bind_edit( )` - the message names the release, read from the documentation\'s deprecations data. From that release on the class does not activate, so the finding is an **error**; unset, `abap2ui5` means abap2UI5 from main, where it is gone. Where `abap2ui5` in the config names an older release the name still exists, and the finding is a warning: a leftover alias.',
  example: 'a( n = `value` v = client->_bind_edit( name ) )',
  remedy: 'a( n = `value` v = client->_bind( name ) )',
  fixNote: 'Rewritten to `client->_bind( )`, the arguments untouched — except where the call passes `custom_mapper_back`/`custom_filter_back`, which is reported without a fix.',
});
