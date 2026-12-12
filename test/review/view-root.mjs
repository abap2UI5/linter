/*
 * display-root-mismatch, widened (2026-12): a document displayed as a VIEW
 * whose root is not `View` of sap.ui.core.mvc, and a popup whose root is in
 * no namespace at all. The probe: a chain migrated from the frozen builder
 * (which wrote the mvc:View root and its xmlns itself) that starts
 * `factory( )->ele( \`Page\` )->a( n = \`titel\` …` got ZERO findings - with
 * no namespace nothing resolves to a UI5 control, so not even the typos were
 * judged - and on the system the view does not load. Fixture:
 * test/fixtures/viewroot.clas.abap. See test/review/README.md for the harness.
 *
 * The controls under such a root stay unjudged ON PURPOSE: UI5 does not fall
 * back to sap.m for an element in no namespace (XMLTemplateProcessor's
 * findControlClass builds `null.<Name>`), so judging them against sap.m
 * would be a guess (rule 5). The root finding is the one finding.
 */
import fs from 'fs';

const RULE = 'display-root-mismatch';

export default async function ({ section, assert, f, checkAbapSource }) {
  const opts = { render: false };
  const src = fs.readFileSync(f('viewroot.clas.abap'), 'utf8');
  const all = checkAbapSource(src, opts).findings;
  const got = all.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.member}:${x.value}@${x.line}`).join(', ') || 'none';
  const lineOf = (needle) => src.slice(0, src.indexOf(needle)).split('\n').length;

  section('display-root-mismatch: a view slot fed a document whose root is not mvc:View', () => {
    const migrated = got.find((x) => x.line === lineOf('->ele( `Page` )->a( n = `titel`'));
    assert(migrated?.member === 'view_display' && migrated.value === 'Page' && migrated.root === 'not-view' && migrated.unqualified === true,
      `the migrated chain: a Page root in no namespace (${show(got)})`);
    assert(migrated?.severity === 'error' && /needs <mvc:View/.test(migrated.message) && /none of it is judged/.test(migrated.message),
      `an error that says the root is the finding and the rest is unjudged (${migrated?.message})`);
    assert(!all.some((x) => x.type === 'unknown-property' || x.type === 'unknown-control'),
      'the controls in no namespace are not judged against sap.m - UI5 looks for null.Page, not sap.m.Page');
    const declared = got.find((x) => x.member === 'view_display' && x.line === lineOf('view->ele( `Page`'));
    assert(declared?.value === 'Page' && !declared.unqualified && !/none of it is judged/.test(declared.message),
      `a Page root with xmlns="sap.m": the root is still not created (${show(got)})`);
    const nested = got.find((x) => x.member === 'nest_view_display');
    assert(nested?.value === 'm:Table' && nested.root === 'not-view', `a nested view slot is a view slot too (${show(got)})`);
  });

  section('display-root-mismatch: a popup root in no namespace, and what is not reported', () => {
    const popups = got.filter((x) => x.member === 'popup_display');
    assert(popups.length === 1 && popups[0].value === 'Dialog' && popups[0].root === 'unqualified'
      && popups[0].line === lineOf('popup->ele( `Dialog`\n        )->a( n = `title`'),
    `only the Dialog without xmlns - a bare control root WITH one is a legitimate fragment (${show(popups)})`);
    assert(got.length === 4, `four in all: View unprefixed in the mvc namespace, mvc:XMLView and an unresolved xmlns stay silent (${show(got)})`);
    // the two directions the rule always had keep their values (the baseline key)
    const roots = checkAbapSource(fs.readFileSync(f('roots.clas.abap'), 'utf8'), opts).findings.filter((x) => x.type === RULE);
    assert(roots.map((x) => x.value).sort().join() === 'core:FragmentDefinition,mvc:View' && roots.every((x) => !x.root),
      `a View in the popup slot and a FragmentDefinition in the view slot (${show(roots)})`);
  });
}
