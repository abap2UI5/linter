import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unknown-control',
  summary: '`sap.m.Shell2` — no such control',
  detail: 'The control name is not in the metadata snapshot under any known library. Almost always a typo or a missing namespace; UI5 fails to load the class and the view never appears. A name another library of the snapshot spells exactly — `ObjectPageLayout` written without `ns`, which resolves to sap.m — is reported as a wrong namespace: the message names the control it is (`sap.uxap.ObjectPageLayout`) and the prefix the view declares for that library, or says that none is declared; several libraries with the name are listed. A control from a custom namespace is out of scope and never reported here.',
  example: 'view->tag( `Objectstatus` )',
  remedy: 'view->tag( `ObjectStatus` )',
  fixNote: 'Where exactly one control of the same library is the written name up to letter case — or one aggregation of the owning control is, since in UI5 XML the first letter decides between the two — the finding names it and `--fix` rewrites the name in the builder call (or the XML tag). A name no single candidate matches that way is reported without a suggestion; the linter does not guess at edit distances. Where nothing is that exact, the one known name an edit away (two for a name of eight characters or more) is named in the message as `closest:` - never as a fix. A wrong namespace carries no fix either, and a name that exists elsewhere is not offered as a case slip of one here: which library was meant is the author\'s to say.',
});
