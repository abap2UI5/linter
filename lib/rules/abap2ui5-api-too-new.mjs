import { defineRule } from '../rule.mjs';
import { datedUses, compareRelease } from '../abap2ui5-usage.mjs';

function check({ code, src, abap2ui5, report }) {
  /* A name of abap2UI5 the release the app runs on does not have yet. Every
   * other rule here judges against abap2UI5's main (the manifest, the
   * mirrors), which is right for a framework that ships from main and wrong
   * for an app on an installation that is not updated: the class does not
   * activate there. Judged only when the release is given (`abap2ui5` in
   * the config, --abap2ui5) and only for names data/abap2ui5-since.json
   * dates - anything older than its first release is not judged, and a name
   * it does not know is not judged either.
   *
   * WHICH names are dated uses lives in lib/abap2ui5-usage.mjs: the client's
   * cs_event constants and methods, a parameter a client method gained later
   * (`nav_app_leave( keep_messages = )`), the builder's statics
   * (`component_path( )`, the call a consumer app failed to activate with)
   * and a parameter a builder method gained later (`a( t = )`). The run
   * summary's `abap2UI5` row reads the same list without a configured
   * release, so the two cannot disagree. Read from `code`, the source with
   * literal content blanked, so a name quoted in a string is no use of it. */
  if (!abap2ui5) return;
  for (const use of datedUses(src, code)) {
    if (compareRelease(use.since, abap2ui5) <= 0) continue;
    report({ member: use.kind, value: use.name, since: use.since, installed: abap2ui5, dedupe: String(use.offset), offset: use.offset });
  }
}

/* how a finding names what it is about: the two kinds the rule started with
 * keep their wording (`cs_event-set_focus`, `client->check_on_event( )`) */
const named = (f) => {
  if (f.member === 'cs_event') return `cs_event-${String(f.value).toLowerCase()}`;
  if (f.member === 'method') return `client->${f.value}( )`;
  if (f.member === 'builder-static') return `z2ui5_cl_ui5_view_builder=>${f.value}( )`;
  if (f.member === 'parameter') return `the parameter ${String(f.value).split('-')[1]} of client->${String(f.value).split('-')[0]}( )`;
  if (f.member === 'builder-parameter') return `the parameter ${String(f.value).split('-')[1]} of the builder's ${String(f.value).split('-')[0]}( )`;
  return String(f.value);
};

export default defineRule({
  id: 'abap2ui5-api-too-new',
  severity: 'error',
  category: 'version',
  scope: 'app',
  message: (f) => `${named(f)} ${f.since === 'main' || f.since === 'DEV' ? `is on abap2UI5's ${f.since} and in no release yet` : `came with abap2UI5 ${f.since}`} — the configured release ${f.installed} does not have it, so the class does not activate there; update abap2UI5 or do without it`,
  check,
});
