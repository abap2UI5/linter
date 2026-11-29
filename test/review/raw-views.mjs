/*
 * Raw *.view.xml / *.fragment.xml: the opt-in layout rule xml-indentation,
 * and the XMLView root settings that are no members of the control.
 * Measured on abap2UI5's own frontend (app/webapp, three files): silent, and
 * App.view.xml's controllerName no longer an unknown-property. Added
 * 2026-11-12. And malformed-xml's character-level half - a bare `&`, an
 * entity XML does not declare (`&nbsp;`), an unquoted attribute value, a raw
 * `<` in one - found by the 2026-11-12 org-wide bug hunt.
 */
import cp from 'child_process';
import fs from 'fs';
import path from 'path';

export default async function ({ section, assert, f, FIX, checkXmlSource }) {
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, { cwd, input, env = {} } = {}) => {
    const r = cp.spawnSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...ENV, ...env }, cwd, input });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };
  const layout = (xml) => checkXmlSource(xml, { render: false, file: 'x.view.xml', rules: { 'xml-indentation': 'hint' } })
    .findings.filter((x) => x.type === 'xml-indentation').map((x) => `${x.member}@${x.line}`);

  section('xml-indentation: judged against the tree, opt-in', () => {
    const good = '<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">\n  <Page>\n    <Button text="A"/>\n    <Button text="B"/>\n  </Page>\n</mvc:View>\n';
    assert(layout(good).length === 0, 'a consistent file is silent');
    const tabs = good.replace(/^ {2}/gm, '\t').replace(/^\t {2}/gm, '\t\t');
    assert(layout(tabs).length === 0, `its own rhythm (tabs) is silent too (${layout(tabs).join()})`);
    const bad = '<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">\n  <Page>\n      <Button text="A"/>\n    <Button text="B"/>\n  <Text text="C"/>\n </Page>\n</mvc:View>\n';
    assert(layout(bad).join() === 'sibling@4,child@5,closing@6', `a sibling out of line, a child at its parent's column, a closing tag off its opening (${layout(bad).join()})`);
    assert(!checkXmlSource(bad, { render: false, file: 'x.view.xml' }).findings.some((x) => x.type === 'xml-indentation'), 'and nothing without the rules entry');
  });

  section('unknown-property: the XMLView root settings are no members', () => {
    const xml = '<mvc:View controllerName="a.b.C" resourceBundleName="a.i18n" xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Page/></mvc:View>';
    const hits = checkXmlSource(xml, { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === 'unknown-property');
    assert(hits.length === 0, `controllerName and resourceBundleName are view settings (${hits.map((x) => x.member).join()})`);
    const typo = checkXmlSource(xml.replace('<Page/>', '<Page titel="x"/>'), { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === 'unknown-property');
    assert(typo.length === 1, 'a typo on a control is still one');
  });

  section('malformed-xml: a stray & or <, an undeclared entity and an unquoted value', () => {
    const doc = (body) => `<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">\n  <Page title="ok">\n${body}\n  </Page>\n</mvc:View>\n`;
    const kinds = (body) => checkXmlSource(doc(body), { render: false, file: 'x.view.xml' })
      .findings.filter((x) => x.type === 'malformed-xml').map((x) => `${x.member}:${x.value}`).sort().join();
    assert(kinds('    <Text text="a & b"/>') === 'bad-entity:&', `a bare & in an attribute (${kinds('    <Text text="a & b"/>')})`);
    assert(kinds('    <Text text="a&nbsp;b"/>') === 'bad-entity:&nbsp;', 'an HTML entity name XML does not declare');
    assert(kinds('    <Text>fish & chips</Text>') === 'bad-entity:&', 'a bare & in character data');
    assert(kinds('    <Text text=x/>') === 'unquoted-attribute:text', 'an unquoted attribute value');
    assert(kinds('    <Text text="a < b"/>') === 'lt-in-attribute:text', 'a raw < in an attribute value');
    // what XML allows stays silent
    const fine = '    <Text text="A &amp; B &lt; &gt; &quot; &apos; &#169; &#xA9;" tooltip=\'say "hi" > bye\'/>\n'
      + '    <!-- a & b < c -->\n    <core:HTML xmlns:core="sap.ui.core"><![CDATA[ a & b ]]></core:HTML>';
    assert(kinds(fine) === '', `the five entities, numeric references, a > in a value, & in a comment and in CDATA (${kinds(fine)})`);
  });

  /* ── a view that is not well-formed is not a clean view ──────────────── */
  /* from the 2026-09-29 round: defects reported against the published 0.8.3 -
   * a view that was not well-formed passed the property gate */

  section('malformed-xml - a mismatched close, an unclosed root and a duplicate attribute', () => {
    const xml = fs.readFileSync(f('malformed.view.xml'), 'utf8');
    const hits = checkXmlSource(xml, { render: false }).findings.filter((x) => x.type === 'malformed-xml');
    const kinds = hits.map((x) => `${x.member}:${x.control}${x.value ? `/${x.value}` : ''}@${x.line}`);
    assert(kinds.join() === 'unclosed-tag:mvc:View@1,duplicate-attribute:Page/title@3,mismatched-tag:contnt/content@7',
      `the three defects, each once, in document order (${kinds.join(', ')})`);
    assert(hits.every((x) => x.severity === 'error'), 'an error - the browser refuses the document');
    const cli = run([f('malformed.view.xml'), '--no-render', '--no-config', '--no-progress']);
    assert(cli.code === 1 && !/Success!/.test(cli.out), `the property-gate-only run fails instead of "Success!" (${cli.code})`);
    const clean = (x) => checkXmlSource(x, { render: false }).findings.filter((y) => y.type === 'malformed-xml').length;
    assert(clean(fs.readFileSync(f('sample.view.xml'), 'utf8')) === 0, 'a well-formed view carries none');
    assert(clean('<mvc:View xmlns:mvc="sap.ui.core.mvc"><core:HTML xmlns:core="sap.ui.core"><![CDATA[<br><b>x]]></core:HTML></mvc:View>') === 0,
      'tags inside CDATA are text');
    assert(clean('<mvc:View xmlns:mvc="sap.ui.core.mvc"><!-- </Page> --></mvc:View>') === 0, 'and so are tags inside a comment');
    const stray = checkXmlSource('<mvc:View xmlns:mvc="sap.ui.core.mvc"/></Page>', { render: false }).findings.filter((y) => y.type === 'malformed-xml');
    assert(stray.length === 1 && stray[0].member === 'stray-close', `a close with nothing open is its own kind (${stray.map((y) => y.member)})`);
    const skipped = checkXmlSource('<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Page><VBox></Page></mvc:View>', { render: false })
      .findings.filter((y) => y.type === 'malformed-xml');
    assert(skipped.length === 1 && skipped[0].member === 'unclosed-tag' && skipped[0].control === 'VBox' && skipped[0].value === 'Page',
      `an element a close further out skips is unclosed, named with the close that skipped it (${skipped.map((y) => `${y.member}:${y.control}/${y.value}`)})`);
  });
}
