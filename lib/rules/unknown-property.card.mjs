import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unknown-property',
  summary: '`Button typ="…"` — no such property, event or association',
  detail: 'The attribute does not exist on the control or anywhere in its inheritance chain. UI5 in future mode rejects the view. A control whose chain leaves the snapshot is never reported as missing a member — the linter does not guess. An attribute whose value the reconstructor could not resolve (a variable, a method result, a `COND`) is judged by its name all the same. One caveat the message now carries: the metadata snapshot is a PIN, so a member released AFTER it is absent here and reports in exactly the shape a typo has. That verdict cannot be split without demoting every real typo with it, so the way out is the `allow` list, which suppresses any finding on one named `Control.member` — `"allow": ["sap.ui.unified.DateTypeRange.ariaHasPopup"]` — rather than switching the rule off for a whole repository.',
  example: 'view->tag( `Button` )->a( n = `typ` v = `Emphasized` )',
  remedy: 'view->tag( `Button` )->a( n = `type` v = `Emphasized` )',
  fixNote: 'Where exactly one property, event, association or aggregation of the control (its parents included) is the written name up to letter case and separators, the finding names it and `--fix` rewrites the attribute name in place. Anything less exact than that is reported without a suggestion. Where nothing is that exact, the one known name an edit away (two for a name of eight characters or more) is named in the message as `closest:` - never as a fix.',
});
