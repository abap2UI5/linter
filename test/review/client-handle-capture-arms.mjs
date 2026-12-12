/*
 * client-handle-capture - a handle decided per arm of an IF / CASE and
 * written once after it (2026-12, the header of a samples-controls overview
 * app). See test/review/README.md for the harness.
 *
 * Correct code the rule cannot fix: the control is opened after the branch,
 * so "write the call at the control" would move it into every arm together
 * with a handle on that control. The multi-arm form stays reported - the
 * attribute is still not judged - but as a hint; one capture in one arm is
 * the warning it was (test/fixtures/handlearms.clas.abap).
 */
import fs from 'fs';

const RULE = 'client-handle-capture';

export default async function ({ section, assert, f, checkAbapSource }) {
  const opts = { render: false };
  const of = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
  const show = (got) => got.map((x) => `${x.member}:${x.severity}:${x.arms ?? '-'}`).join() || 'none';

  section('client-handle-capture: a handle written in exclusive arms is a hint, one arm stays a warning', () => {
    const src = fs.readFileSync(f('handlearms.clas.abap'), 'utf8');
    const got = of(src);
    const press = got.find((x) => x.member === 'press');
    assert(got.length === 2, `one finding per captured name (${show(got)})`);
    assert(press?.severity === 'hint' && press.arms === 3 && !press.fixes && /3 exclusive arms/.test(press.message),
      `the three-arm press is a hint naming its arms, without a fix (${show(got)})`);
    const value = got.find((x) => x.member === 'value');
    assert(value?.severity === 'warning' && value.arms === undefined, `a capture in one arm alone is still a warning (${show(got)})`);
  });

  section('client-handle-capture: CASE arms count, two writes in one arm do not', () => {
    const app = (body) => 'CLASS zcl_c DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_mode TYPE string.\nENDCLASS.\n\n'
      + 'CLASS zcl_c IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    DATA press TYPE string.\n'
      + '    IF client->check_on_event( `A` ) OR client->check_on_event( `B` ).\n      RETURN.\n    ENDIF.\n'
      + body
      + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
      + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
      + '        )->ele( `Page` )->tag( `Button` )->a( n = `press` v = press )->end( ).\n'
      + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
    const cased = of(app('    CASE mv_mode.\n      WHEN `a`.\n        press = client->_event( `A` ).\n      WHEN OTHERS.\n        press = client->_event( `B` ).\n    ENDCASE.\n'));
    assert(cased.length === 1 && cased[0].severity === 'hint' && cased[0].arms === 2, `two WHEN arms (${show(cased)})`);
    const same = of(app('    IF mv_mode IS NOT INITIAL.\n      press = client->_event( `A` ).\n      press = client->_event( `B` ).\n    ENDIF.\n'));
    assert(same.length === 1 && same[0].severity === 'warning', `two writes in one arm are not exclusive (${show(same)})`);
  });
}
