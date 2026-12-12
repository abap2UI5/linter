/*
 * aggregation-as-attribute - an aggregation filled from an attribute that
 * XMLTemplateProcessor drops. From a consumer app (2026-12) whose sap.m.Column
 * got its header as `)->a( n = \`header\` v = \`Name\` )`: no column headers,
 * and the property gate green, because unknown-property accepts any member
 * name, aggregations included. Fixture: test/fixtures/aggregationattr.clas.abap.
 * See test/review/README.md for the harness.
 *
 * What XMLTemplateProcessor does (1.71 and 1.154 alike): a 0..1 aggregation
 * with `altTypes` parses the value, a 0..n aggregation takes a binding, and
 * everything else is dropped - a 0..1 aggregation without altTypes whatever
 * the value is. The snapshot carries `altTypes` for that (generator).
 */
import fs from 'fs';

const RULE = 'aggregation-as-attribute';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const src = fs.readFileSync(f('aggregationattr.clas.abap'), 'utf8');
  const of = (r) => r.findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.control}.${x.member}@${x.line}`).join(', ') || 'none';
  const lineOf = (needle, nth = 0) => {
    let at = -1;
    for (let i = 0; i <= nth; i++) at = src.indexOf(needle, at + 1);
    return src.slice(0, at).split('\n').length;
  };

  section('aggregation-as-attribute: a 0..1 aggregation without altTypes, and a 0..n one with a plain value', () => {
    const got = of(checkAbapSource(src, opts));
    assert(got.length === 4, `four - two headers, a footer, a list's items (${show(got)})`);
    assert(got.every((x) => x.severity === 'error'), 'an error - UI5\'s future mode rejects the view');
    const header = got.find((x) => x.value === 'Name');
    assert(header?.control === 'sap.m.Column' && header.member === 'header' && header.single === true
      && header.line === lineOf('n = `header` v = `Name`'), `the literal header, at its attribute (${show(got)})`);
    assert(/put a control into <header>/.test(header?.message || ''), `the message names the remedy (${header?.message})`);
    const footer = got.find((x) => x.member === 'footer');
    assert(footer?.value === '{/MV_TIP}', 'a binding on a 0..1 aggregation without altTypes is dropped as well - reported');
    const unresolved = got.find((x) => x.member === 'header' && x.value === undefined);
    assert(unresolved?.line === lineOf('v = lv_text'), `a value the reconstructor could not follow: a 0..1 slot drops any value (${show(got)})`);
    const items = got.find((x) => x.control === 'sap.m.List');
    assert(items?.member === 'items' && items.single === false && items.value === 'Rows' && /takes a binding only/.test(items.message),
      `a plain value on a 0..n aggregation (${show(got)})`);
  });

  section('aggregation-as-attribute: what is not reported', () => {
    const got = of(checkAbapSource(src, opts));
    const names = got.map((x) => `${x.control}.${x.member}`);
    for (const ok of ['sap.m.Table.items', 'sap.m.Button.tooltip', 'sap.ui.layout.form.SimpleForm.title', 'sap.ui.table.Table.rows',
      'sap.ui.table.Column.label', 'sap.ui.table.Column.template']) {
      assert(!names.includes(ok), `${ok} - a bound 0..n aggregation or a 0..1 one with altTypes (${show(got)})`);
    }
    assert(!got.some((x) => x.line === lineOf('`{= ${/MT_ROWS} }`')), 'an expression binding on a 0..n aggregation is a binding');
    const xml = (body) => of(checkXmlSource(`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Page>${body}</Page></mvc:View>`, opts));
    assert(xml('<Button text="x" tooltip="tip"/><Label text="x" labelFor="b"/><Button id="b" text="y"/>').length === 0,
      'a property, an association and an altTypes aggregation in an XML view');
    const bad = xml('<Panel headerToolbar="Bar"/>');
    assert(bad.length === 1 && bad[0].member === 'headerToolbar', `the XML form is judged too (${show(bad)})`);
  });
}
