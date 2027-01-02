/*
 * A property whose type is neither a closed set nor free text but a small
 * grammar (2027-01): the span of a Grid. `S12 M6 L4` names three right sizes
 * in the wrong order, and the view does not load. The snapshot carried the
 * regex since invalid-css-value, and nothing asked it: only the render gate
 * reported these.
 *
 * Every verdict below was asked of UI5 1.154 first - the value in a view,
 * XMLView.create with and without `future` mode: both refuse it, the parser in
 * the one and the setter in the other. The regexes of the grid and ratio types
 * 1.71.81 has are the same there; the ranges of a ColumnLayout only grew.
 *
 * Fixture: test/fixtures/valuegrammar.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'node:fs';
import { loadSnapshot } from '../../lib/properties.mjs';
import { grammarProblem } from '../../lib/value-grammars.mjs';

const RULE = 'invalid-property-value';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const src = fs.readFileSync(f('valuegrammar.clas.abap'), 'utf8');
  const all = checkAbapSource(src, { render: false }).findings;
  const got = all.filter((x) => x.type === RULE);
  const show = (list = got) => list.map((x) => `${x.line}:${x.member}:${x.value}`).join(' | ') || 'none';

  section('invalid-property-value: a Grid span outside its grammar', () => {
    assert(got.map((x) => x.value).join() === 'S12 M6 L4,4 6 12', `the two spans, not the accepted nor the bound one (${show()})`);
    const [order, bare] = got;
    assert(order?.severity === 'error' && order.memberType === 'sap.ui.layout.GridSpan' && order.suggestion === 'L4 M6 S12', `the order is repaired (${order?.suggestion})`);
    assert(/defaultSpan="S12 M6 L4" is no sap\.ui\.layout\.GridSpan — UI5 throws on it and the view fails to load; write the letters XL, L, M and S in this order, .* — did you mean L4 M6 S12\?$/.test(order?.message ?? ''), `the message (${order?.message})`);
    assert(bare && !bare.suggestion, 'numbers without letters: nothing to repair them from');
  });

  section('invalid-css-value: a gap is one or two CSS sizes', () => {
    const gaps = all.filter((x) => x.type === 'invalid-css-value');
    assert(gaps.length === 1 && gaps[0].value === '1 rem' && gaps[0].suggestion === '1rem', `the blank before the unit, and not the padded pair (${show(gaps)})`);
  });

  section('grammarProblem: value by value, as UI5 1.154 answers', () => {
    const data = loadSnapshot();
    const wrong = [];
    for (const [type, accepted, refused] of [
      ['sap.ui.layout.GridSpan', ['', 'L4', 'xl2 l3 m6 s12', 'XL3L4', ' L4 M6 S12', 'M6 S12'],
        { 'L4, M6, S12': 'L4 M6 S12', 'L4  M6 S12': 'L4 M6 S12', 'L4 M6 S12 ': 'L4 M6 S12', 'L6 XL3': 'XL3 L6', 'L4 M6 S13': null, 'L4 M6 S0': null, 'L4 L6 S12': null, 'L4 M6 X12': null, 'L4 M6 S12 auto': null }],
      ['sap.ui.layout.GridIndent', ['L0 M0', 'L11'], { L12: null, 'S0 L2': 'L2 S0' }],
      ['sap.ui.layout.BoxesPerRowConfig', ['XL7 L4 M3 S1'], { 'S1 M2 L4': 'L4 M2 S1' }],
      ['sap.ui.layout.cssgrid.CSSGridLine', ['1 / 3', 'span 2', '2 / span 2', 'auto', '-1'], { '1/3': '1 / 3', 'Span 2': 'span 2', first: null }],
      ['sap.f.DynamicPageTitleShrinkRatio', ['1:1.6:1.6'], { '1.6:1': null, '1/1/1': '1:1:1' }],
      ['sap.ui.layout.form.ColumnsM', ['1', '3', '1.5'], { 4: null, 0: null }],
      ['sap.ui.layout.form.ColumnCells', ['12', '-1'], { 13: null, 0: null }],
      ['sap.ui.layout.form.EmptyCells', ['0', '11'], { 12: null }],
      ['sap.ui.core.URI', ['any thing'], {}],
      // refused in `future` mode only: the Select comes up with its default ratio
      ['sap.m.SelectColumnRatio', ['3/2'], {}],
    ]) {
      for (const v of accepted) if (grammarProblem(data, type, v)) wrong.push(`${type} refuses ${v}`);
      for (const [v, suggestion] of Object.entries(refused)) {
        const p = grammarProblem(data, type, v);
        if (!p?.expected || p.suggestion !== suggestion) wrong.push(`${type} ${v}: ${JSON.stringify(p)}`);
      }
    }
    assert(wrong.length === 0, `each value (${wrong.join(' | ') || 'all'})`);
  });

  section('invalid-property-value: the span of a GridData, in a raw view', () => {
    const xml = (span) => `<mvc:View xmlns="sap.m" xmlns:l="sap.ui.layout" xmlns:mvc="sap.ui.core.mvc">\n<Text text="a"><layoutData><l:GridData span="${span}"/></layoutData></Text>\n</mvc:View>\n`;
    const of = (span) => checkXmlSource(xml(span), { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === RULE);
    assert(of('S12 M6').length === 1 && of('M6 S12').length === 0 && of('{SPAN}').length === 0, 'the order, and a binding left alone');
  });
}
