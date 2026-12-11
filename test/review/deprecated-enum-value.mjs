/*
 * A deprecated VALUE of an enum, from abap2UI5's backlog item
 * linter-deprecated-enum-value (2026-12-11). See test/review/README.md for
 * the harness.
 *
 * The snapshot recorded which values an enum has and since when (`enums`,
 * `enumSince`), not which are deprecated, so sap.m.Input type="Date" -
 * deprecated since 1.9.1 - passed every deprecation rule. The generator now
 * reads @deprecated on an enum value into `enumDeprecated`, and the value
 * check reports it under the existing ids: member-deprecated when it is in
 * effect at the target, deprecated-after-target up to the horizon.
 */
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GENERATOR = path.join(ROOT, 'scripts', 'generate-metadata.mjs');

const app = (chain) => 'CLASS zcl_de DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_val TYPE string.\n    DATA mv_n TYPE i.\n'
  + 'ENDCLASS.\n\nCLASS zcl_de IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, FIX, checkAbapSource }) {
  const run = (src, more = {}) => checkAbapSource(src, { render: false, minUi5: '1.71', ...more }).findings;
  const of = (fs, type) => fs.filter((x) => x.type === type);
  const show = (fs) => fs.map((x) => `${x.type}:${x.control}.${x.member}=${x.value}`).join() || 'none';

  section('deprecated enum value: the generator reads @deprecated on a value', () => {
    const out = JSON.parse(execFileSync(process.execPath,
      [GENERATOR, '--parse', path.join(FIX, 'metadata', 'deprecated-enum.js'), '--base', 'my/lib'], { encoding: 'utf8' }));
    const dep = out.enumDeprecated?.['my.lib.Mode'];
    assert(dep?.Date?.since === '1.9.1', `Date: since 1.9.1 (${JSON.stringify(dep?.Date)})`);
    assert(dep?.Week?.since === '1.120' && /use Text/.test(dep?.Week?.text ?? ''), `Week: since and text (${JSON.stringify(dep?.Week)})`);
    assert(!dep || !('Text' in dep), 'a value without @deprecated is not listed');
    assert(out.enumSince?.['my.lib.Mode']?.Week === '1.40', `the @since beside it is still read (${JSON.stringify(out.enumSince?.['my.lib.Mode'])})`);
  });

  section('deprecated enum value: reported under member-deprecated and deprecated-after-target', () => {
    const input = run(app('        )->tag( `Input` )->a( n = `type` v = `Date` )->a( n = `value` v = client->_bind( mv_val )'));
    const md = of(input, 'member-deprecated');
    assert(md.length === 1 && md[0].control === 'sap.m.Input' && md[0].member === 'type' && md[0].value === 'Date', `sap.m.Input type="Date" (${show(input)})`);
    assert(/type="Date" is deprecated \(since 1\.9\.1\)/.test(md[0]?.message ?? ''), `the message names the value and, with no text, the release (${md[0]?.message})`);
    // sap.m.OverflowToolbarPriority.Never: deprecated 1.48, after a 1.40 target, within a 1.71 horizon
    const tb = app('        )->tag( `Button` )->a( n = `text` v = `x` )->ele( `layoutData` )->tag( `OverflowToolbarLayoutData` )->a( n = `priority` v = `Never`');
    const after = run(tb, { minUi5: '1.40', deprecatedAt: '1.71' });
    const dat = of(after, 'deprecated-after-target');
    assert(dat.length === 1 && dat[0].member === 'priority' && dat[0].value === 'Never', `a value deprecated after the target (${show(after)})`);
    assert(/priority="Never"/.test(dat[0]?.message ?? ''), `the hint names the value (${dat[0]?.message})`);
    assert(of(after, 'member-deprecated').length === 0, 'and is no member-deprecated there');
    assert(of(run(tb, { minUi5: '1.40' }), 'deprecated-after-target').length === 0, 'without a horizon, nothing');
    assert(of(run(tb), 'member-deprecated').length === 1, 'at a 1.71 target the same value is member-deprecated');
  });

  section('deprecated enum value: what is not reported', () => {
    const none = (chain, why, more) => {
      const got = run(app(chain), more).filter((x) => /deprecated/.test(x.type));
      assert(got.length === 0, `${why} (${show(got)})`);
    };
    none('        )->tag( `Input` )->a( n = `type` v = `Number` )->a( n = `value` v = client->_bind( mv_val )', 'a value that is not deprecated');
    none('        )->tag( `Input` )->a( n = `type` v = client->_bind( mv_val ) )->a( n = `value` v = client->_bind( mv_val )', 'a bound value');
    none('        )->tag( `Input` )->a( n = `type` v = COND #( WHEN mv_n = 1 THEN `Date` ELSE `Text` ) )->a( n = `value` v = client->_bind( mv_val )', 'a branch of a literal COND');
    none('        )->tag( `Input` )->a( n = `type` v = mv_val )->a( n = `value` v = client->_bind( mv_val )', 'an unresolved value');
    none('        )->tag( `Text` )->a( n = `text` v = `Date`', 'a string property holding `Date`');
    none('        )->tag( `Input` )->a( n = `value` v = `Date`', 'the value property of an Input holding `Date`');
  });
}
