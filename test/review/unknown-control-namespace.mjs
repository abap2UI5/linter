/*
 * unknown-control, the namespace reading (2027-01). A control named without
 * its `ns` resolves to the default namespace - `tag( \`ObjectPageLayout\` )`
 * is sap.m.ObjectPageLayout - and the finding said "typo?" about a name that
 * is spelled right: the near match looks inside the SAME library only, so it
 * had nothing to offer. The finding now names the control of that exact name
 * in another library of the snapshot (`elsewhere`), and the prefix the
 * element's scope declares for it (`prefix`) when there is one candidate.
 * For the message only, never a fix. Fixture:
 * test/fixtures/wrongnamespace.clas.abap. See test/review/README.md for the
 * harness.
 */
import fs from 'fs';

const RULE = 'unknown-control';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const src = fs.readFileSync(f('wrongnamespace.clas.abap'), 'utf8');
  const got = checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
  const show = () => got.map((x) => `${x.control}>${x.elsewhere ?? '-'}[${x.prefix ?? '-'}]`).join(' | ') || 'none';
  const of = (control) => got.find((x) => x.control === control);

  section('unknown-control: a name that exists in another library is a wrong namespace, not a typo', () => {
    assert(got.length === 5, `five unknown controls in the fixture (${show()})`);
    const missing = of('sap.m.ObjectPageLayout');
    assert(missing?.elsewhere === 'sap.uxap.ObjectPageLayout' && missing.prefix === 'uxap',
      `a missing ns: the library that has the name, and the prefix declared for it (${show()})`);
    assert(/it is sap\.uxap\.ObjectPageLayout: wrong namespace \(declared here as uxap\)/.test(missing?.message) && !/typo/.test(missing.message),
      `the message names both and no longer asks for a typo (${missing?.message})`);
    const prefixed = of('sap.uxap.Button');
    assert(prefixed?.elsewhere === 'sap.m.Button' && prefixed.prefix === '' && /default namespace here: write it without a prefix/.test(prefixed.message),
      `a sap.m control under a prefix: the default namespace is the answer (${prefixed?.message})`);
    assert(!/webcomponents/.test(prefixed?.elsewhere ?? ''), 'the generated web-component wrappers of the same name are no candidate');
    const undeclared = of('sap.m.TreeTable');
    assert(undeclared?.elsewhere === 'sap.ui.table.TreeTable' && undeclared.prefix === undefined
      && /no prefix is declared for sap\.ui\.table here/.test(undeclared.message),
      `a library the document declares no prefix for is named as that (${undeclared?.message})`);
  });

  section('unknown-control: several libraries with the name are listed, and a typo stays a typo', () => {
    const several = of('sap.ui.layout.form.Title');
    const names = (several?.elsewhere ?? '').split(', ');
    assert(names.length > 1 && names.includes('sap.m.Title') && names.includes('sap.ui.core.Title') && several.prefix === undefined
      && several.message.includes(`the name exists as ${several.elsewhere}: wrong namespace?`),
      `several candidates: listed, none chosen (${several?.message})`);
    // read before the case slip: `Title` is the form's `title` aggregation up to case, and the fix wrote that
    assert(several?.suggestion === undefined && !several.fix && !/did you mean/.test(several.message),
      `a name another library spells exactly is not also a case slip of one here (${several?.message})`);
    const typo = of('sap.m.Labell');
    assert(typo && typo.elsewhere === undefined && typo.near === 'Label' && /typo\? \(closest: Label\)/.test(typo.message),
      `a name no library has keeps the typo reading and its nearest name (${typo?.message})`);
    assert(got.every((x) => !x.fix || x.suggestion), 'a wrong namespace carries no fix: which library was meant is the author\'s to say');
  });

  section('unknown-control: the same reading in an XML view, through the scope of the element', () => {
    const xml = '<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">\n  <Page>\n    <l:VBox xmlns:l="sap.ui.layout">\n      <Grid/>\n      <l:Button/>\n    </l:VBox>\n  </Page>\n</mvc:View>\n';
    const found = checkXmlSource(xml, opts).findings.filter((x) => x.type === RULE);
    const grid = found.find((x) => x.control === 'sap.m.Grid');
    assert(grid?.elsewhere === 'sap.ui.layout.Grid' && grid.prefix === 'l',
      `a prefix declared on an ancestor element is in scope (${found.map((x) => `${x.control}>${x.elsewhere}[${x.prefix}]`).join(' | ')})`);
    const button = found.find((x) => x.control === 'sap.ui.layout.Button');
    assert(button?.elsewhere === 'sap.m.Button' && button.prefix === '', `and the default namespace from the root (${button?.message})`);
  });
}
