/*
 * Literals UI5 throws on that no enum, number or CSS type describes (2027-01):
 * `span="S12 M6 L3"`, `gridColumn="1/3"`, `sticky="HeaderToolbar, ColumnHeaders"`,
 * `minScreenWidth="600"`, `dateValue="2027-01-02"`. Each takes the whole view
 * down and the property gate said nothing.
 *
 * Found by setting every property of every control of the snapshot to a few
 * literals in the render gate's runtime (UI5 1.154, future mode on and off)
 * and comparing with the property gate. The verdicts in the tables below are
 * the ones the runtime gave.
 *
 * Fixture: test/fixtures/valueformats.clas.abap. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';
import { applyFixes } from '../../lib/fix.mjs';

const RULE = 'invalid-property-value';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const xml = (body) => checkXmlSource('<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc" xmlns:f="sap.f" xmlns:l="sap.ui.layout" xmlns:g="sap.ui.layout.cssgrid">\n'
    + `${body}\n</mvc:View>\n`, { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === RULE);
  const attr = (s) => s.replace(/"/g, '&quot;');

  /* [what, element, accepted literals, { refused literal: its repair or null }] */
  const table = [
    ['a Grid span', (v) => `<Text text="a"><layoutData><l:GridData span="${v}"/></layoutData></Text>`,
      ['L3 M6 S12', 'XL2 L3', 'L3M6S12', 'l3 m6 s12', ''],
      { 'S12 M6 L3': 'L3 M6 S12', 'L3,M6,S12': 'L3 M6 S12', 'L3  M6': 'L3 M6', 'L13 M6': null, 12: null, 'L3 L4': null }],
    ['a grid line', (v) => `<Text text="a"><layoutData><g:GridItemLayoutData gridColumn="${v}"/></layoutData></Text>`,
      ['1 / 3', 'span 2', 'span2 / 4', 'auto', '2', ''],
      { '1/3': '1 / 3', '1 /3': '1 / 3', first: null }],
    ['minScreenWidth', (v) => `<Table><columns><Column minScreenWidth="${v}"/></columns></Table>`,
      ['600px', '40em', 'Tablet', 'TABLET', ''],
      { 600: null, '600 px': '600px', ' Tablet': 'Tablet', Tablett: null, '50%': null }],
    ['sticky, declared on ListBase', (v) => `<Table sticky="${v}"/>`,
      ['ColumnHeaders', 'HeaderToolbar,ColumnHeaders'],
      { 'HeaderToolbar, ColumnHeaders': 'HeaderToolbar,ColumnHeaders', columnHeaders: 'ColumnHeaders', '': null }],
    ['hiddenInPopin', (v) => `<Table hiddenInPopin="${v}"/>`,
      ['None,Low'], { 'Low, Medium': 'Low,Medium', low: 'Low' }],
    ['a date property', (v) => `<DatePicker dateValue="${attr(v)}"/>`,
      ['', 'null'], { '2027-01-02': null, 20270102: null, '"2027-01-02"': null }],
    ['areaShrinkRatio', (v) => `<f:DynamicPageTitle areaShrinkRatio="${v}"/>`,
      ['1:1.6:1.6'], { '1 : 2 : 1': '1:2:1', '1:2': null }],
  ];

  section('invalid-property-value: a literal with a format of its own', () => {
    for (const [what, element, accepted, refused] of table) {
      const wrong = accepted.filter((v) => xml(element(v)).length);
      assert(wrong.length === 0, `${what}: what UI5 takes is not reported (${wrong.join(' | ') || 'none'})`);
      for (const [v, repair] of Object.entries(refused)) {
        const hits = xml(element(v));
        assert(hits.length === 1 && hits[0].severity === 'error' && (hits[0].suggestion ?? null) === repair,
          `${what}: "${v}" is refused, repair ${repair} (${hits.map((h) => h.suggestion ?? 'no repair').join() || 'not reported'})`);
      }
    }
    assert(xml('<Select columnRatio="3/2"/>').length === 0, 'sap.m.Select keeps its default instead of throwing');
    assert(xml('<DatePicker dateValue="{/DAY}"/><Table sticky="{/STICKY}"/>').length === 0, 'a binding is a runtime matter');
  });

  section('invalid-property-value: a literal with a format, from an app class', () => {
    const src = fs.readFileSync(f('valueformats.clas.abap'), 'utf8');
    const of = (s) => checkAbapSource(s, { render: false }).findings.filter((x) => x.type === RULE);
    const got = of(src);
    assert(got.map((x) => x.member).join() === 'defaultSpan,sticky,dateValue,minScreenWidth', `the four refused ones (${got.map((x) => `${x.line}:${x.member}`).join(' | ')})`);
    assert(/is no sap\.ui\.layout\.GridSpan — UI5 throws on it and the view fails to load; write the letters XL, L, M and S in this order.*did you mean L3 M6 S12\?$/.test(got[0]?.message ?? ''), `the message (${got[0]?.message})`);
    assert(/JavaScript Date, which no attribute text can spell: bind value with a valueFormat/.test(got[2]?.message ?? ''), `a picker is told about value (${got[2]?.message})`);
    assert(/through a formatter such as DateAbapDateToDateObject/.test(xml('<PlanningCalendar startDate="2027-01-02"/>')[0]?.message ?? ''), 'a date with no text twin is told about the formatter');
    const out = applyFixes(src, got).output;
    assert(!/S12 M6 L3|HeaderToolbar, /.test(out) && of(out).map((x) => x.member).join() === 'dateValue,minScreenWidth', '--fix repairs order and separator; a date and a missing unit stay');
  });
}
