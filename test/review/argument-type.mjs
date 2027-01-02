/*
 * An argument of a type the view builder or `client` does not take (2027-01).
 * `a( v TYPE string )` is passed by reference, so a counter, a `c LENGTH 4`,
 * a date or a text symbol behind `v =` is a syntax error on a system, which
 * the transpiled runtime does not check. Two pulls of users' systems met it
 * (abap2UI5's abap-check skill: the NUMC of 2026-11-24, the text symbol of
 * 2026-09-16); what else is refused was asked of abaplint 2.120.155,
 * `check_syntax`, with the sources of abap2UI5: it reports every line this
 * fixture expects a finding on, and nothing on the corrected class.
 *
 * Fixture: test/fixtures/argumenttype.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'node:fs';
import { abapModel } from '../../lib/abap-model.mjs';
import { operandTypes } from '../../lib/operand-type.mjs';
import { applyFixes } from '../../lib/fix.mjs';

const RULE = 'argument-type-not-compatible';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('argumenttype.clas.abap'), 'utf8');
  const run = (s) => checkAbapSource(s, { render: false }).findings.filter((x) => x.type === RULE);
  const got = run(src);
  const show = () => got.map((x) => `${x.line}:${x.member}:${x.value}`).join(' | ') || 'none';

  section('argument-type-not-compatible: what is not a string, not clike, not an integer', () => {
    const want = ['a( v ) count', 'a( t ) code', 'a( t ) me->day', 'a( v ) s_row-qty', "a( v ) 'Save'(001)", 'a( v ) 3', 'a( v ) lines',
      'a( t ) <row>-unit', '_event( arg ) row->qty', 'message_toast_display( text ) count', 'message_toast_display( duration ) 3000', 'timer_set( delay_ms ) title'];
    const have = [...got].sort((a, b) => a.line - b.line).map((x) => `${x.member} ${x.value}`);
    assert(have.join() === want.join(), `these, and only these (${show()})`);
    assert(got.every((x) => x.severity === 'error'), 'an error: the class does not activate');
    const first = got.find((x) => x.value === 'count' && x.member === 'a( v )');
    assert(/^count is TYPE i, but a\( v \) is typed string .*the class does not activate .*pass \|\{ count \}\|$/.test(first?.message ?? ''), `the message (${first?.message})`);
  });

  section('argument-type-not-compatible: the correction', () => {
    const fixed = applyFixes(src, got).output;
    assert(/v = \|\{ count \}\|/.test(fixed) && /v = \|\{ 'Save'\(001\) \}\|/.test(fixed) && /duration = \|\{ 3000 \}\|/.test(fixed), 'the value goes into a string template');
    const left = run(fixed);
    assert(left.length === 1 && left[0].member === 'timer_set( delay_ms )', `an i parameter has no correction (${left.map((x) => x.member).join()})`);
  });

  section('operandTypes: one data object, by its declaration', () => {
    const model = abapModel(src);
    const familyOf = operandTypes(model);
    const at = src.indexOf('page->tag(');
    const want = {
      count: 'i', 'me->count': 'i', code: 'c', 'code(2)': 'c', 'day+4(2)': 'd', day: 'd', title: 'string', active: 'flag', lines: 'i', 's_row-qty': 'i', 's_row-unit': 'c',
      '<row>-qty': 'i', 'row->qty': 'i', 'sy-tabix': 'i', 'sy-uname': 'c', '12': 'i', "'It''s'(002)": 'c', 'TEXT-001': 'c',
      other: null, 's_row-ext': null, s_row: null, t_row: null, nowhere: null, 'count + 1': null, 'lines( t_row )': null, '`x`': null, "'x'": null, 'title(3)': null, 'sy-zzz': null,
    };
    const wrong = Object.entries(want).filter(([v, w]) => (familyOf(v, at)?.family ?? null) !== w).map(([v]) => `${v} -> ${familyOf(v, at)?.family}`);
    const local = src.replace('page->tag(', () => 'TYPES: BEGIN OF ty_s_row, qty TYPE string, END OF ty_s_row.\n    page->tag(');
    const of = (text, v) => operandTypes(abapModel(text))(v, text.indexOf('page->tag('));
    assert(/ty_s_row/.test(src) && of(local, 's_row-qty') === null && of(local, 'count')?.family === 'i', 'a type a method declares again is two types');
    const second = `${src}\nCLASS lcl_x DEFINITION.\n  PUBLIC SECTION.\n    DATA count TYPE string.\nENDCLASS.\n`;
    assert(of(second, 'count') === null, 'a second class in the source: whose attribute it is stays open');
    assert(wrong.length === 0, `each operand (${wrong.join(' | ') || 'all'})`);
  });
}
