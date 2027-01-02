/*
 * undeclared-namespace - the prefix of an ATTRIBUTE (2027-01). An Input with
 * `core:require` in a view that declares no `xmlns:core` - no `core:` control
 * is in it, so nothing else asks for the declaration - is refused by the
 * browser's XML parser as a whole ("Namespace prefix core for require on
 * Input is not defined"), and the rule read tag names only.
 *
 * Fixture: test/fixtures/attributens.clas.abap. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';
import { applyFixes } from '../../lib/fix.mjs';

const RULE = 'undeclared-namespace';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const src = fs.readFileSync(f('attributens.clas.abap'), 'utf8');
  const only = (r) => r.findings.filter((x) => x.type === RULE);
  const show = (got) => got.map((x) => `${x.line}:${x.member}:${x.value}`).join(' | ') || 'none';
  const xml = (body) => only(checkXmlSource(`<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">\n${body}\n</mvc:View>\n`, { ...opts, file: 'x.view.xml' }));

  section('undeclared-namespace: an attribute prefix nothing declares', () => {
    const got = only(checkAbapSource(src, opts));
    assert(got.map((x) => `${x.control}:${x.value}`).join() === 'Input:core:require,Text:app:kind',
      `one per prefix and element; xml:, and a prefix the element declares, are not (${show(got)})`);
    assert(src.split('\n')[got[0].line - 1].includes('core:require'), `at the attribute (${show(got)})`);
    assert(/^the attribute core:require of <Input> uses the namespace prefix 'core', which is never declared/.test(got[0].message), got[0].message);
  });

  section('undeclared-namespace: the fix declares a conventional attribute prefix', () => {
    const fixed = applyFixes(src, only(checkAbapSource(src, opts))).output;
    assert(fixed.includes('n = `xmlns:core` v = `sap.ui.core`'), 'xmlns:core goes to the root');
    const left = only(checkAbapSource(fixed, opts));
    assert(left.map((x) => x.member).join() === 'app', `and app, which could be any namespace, stays (${show(left)})`);
  });

  section('undeclared-namespace: attributes of a raw view, element by element', () => {
    assert(xml('<Text app:key="a" text="b"/>\n<Text app:key="a" text="b"/>').map((x) => x.line).join() === '2,3', 'each element, at its line');
    assert(xml('<Page><content app:key="a"/></Page>').length === 1, 'an aggregation tag');
    assert(xml('<h:div xmlns:h="http://www.w3.org/1999/xhtml" app:key="a"/>').length === 1, 'native markup');
    assert(xml('<Page xmlns:app="urn:a"><Text app:key="a" text="b"/></Page>').length === 0, 'declared on an element further out');
    const icon = xml('<core:Icon core:require="{ A: \'my/A\' }" src="sap-icon://add"/>');
    assert(icon.length === 1 && icon[0].value === undefined, `the prefix of the tag itself is said once, at the tag (${show(icon)})`);
  });
}
