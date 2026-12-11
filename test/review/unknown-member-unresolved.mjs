/*
 * unknown-property on an attribute whose VALUE the reconstructor could not
 * resolve - from abap2UI5's backlog item
 * linter-unknown-member-behind-unresolved-value (2026-12-10). See
 * test/review/README.md for the harness.
 *
 * A value the reconstructor cannot turn into a string (a local variable, a
 * method result, a COND) drops the attribute from the document into
 * `unresolvedAttrs`; the property walk ran member-too-new on its name but not
 * the existence check, so `a( n = \`texxt\` v = lv_txt )` was green while the
 * same typo with a binding was an error.
 */
const app = (chain, { defs = '', body = '' } = {}) => 'CLASS zcl_um DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    DATA mv_val TYPE string.\n' + defs
  + '    METHODS get_text RETURNING VALUE(r) TYPE string.\n'
  + 'ENDCLASS.\n\nCLASS zcl_um IMPLEMENTATION.\n  METHOD get_text.\n    r = `x`.\n  ENDMETHOD.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(lv_txt) = get_text( ).\n' + body
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const unknown = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === 'unknown-property');

  section('unknown member behind an unresolved value: the name is judged', () => {
    const src = app('        )->tag( `Button` )->a( n = `texxt` v = lv_txt');
    const got = unknown(src);
    assert(got.length === 1 && got[0].member === 'texxt' && got[0].control === 'sap.m.Button',
      `a typo with a variable value is reported (${got.map((x) => `${x.control}.${x.member}`).join() || 'none'})`);
    const line = src.split('\n').findIndex((l) => l.includes('texxt')) + 1;
    assert(got[0]?.line === line, `at the attribute's line (${got[0]?.line}, want ${line})`);
    // a method result and a COND with a non-literal arm are the same blind spot
    const call = unknown(app('        )->tag( `Button` )->a( n = `texxt` v = get_text( )'));
    assert(call.length === 1, `a method result as the value (${call.length})`);
    const cond = unknown(app('        )->tag( `Button` )->a( n = `typ` v = COND #( WHEN 1 = 1 THEN `Accept` ELSE lv_txt )'));
    assert(cond.length === 1 && cond[0].member === 'typ', `a COND with a variable arm (${cond.map((x) => x.member).join() || 'none'})`);
    // a COND whose every arm is a literal (branchValues) as well
    const lit = unknown(app('        )->tag( `Button` )->a( n = `typ` v = COND #( WHEN 1 = 1 THEN `Accept` ELSE `Reject` )'));
    assert(lit.length === 1 && lit[0].member === 'typ', `a COND of literals (${lit.map((x) => x.member).join() || 'none'})`);
    // a case-only difference carries the same suggestion as a literal does
    const cased = unknown(app('        )->tag( `Button` )->a( n = `Text` v = lv_txt'));
    assert(cased[0]?.suggestion === 'text', `the case-only match is suggested (${cased[0]?.suggestion})`);
    assert(cased[0]?.fixes?.length === 1, `and carries the fix that rewrites the name (${JSON.stringify(cased[0]?.fixes)})`);
  });

  section('unknown member behind an unresolved value: what stays silent', () => {
    // a real member with a variable value
    assert(unknown(app('        )->tag( `Button` )->a( n = `text` v = lv_txt')).length === 0, 'a known member');
    // an inherited member and an event
    assert(unknown(app('        )->tag( `Button` )->a( n = `tooltip` v = lv_txt )->a( n = `press` v = lv_txt')).length === 0, 'inherited members and events');
    // framework attributes: id, class, a colon name
    assert(unknown(app('        )->tag( `Button` )->a( n = `id` v = lv_txt )->a( n = `class` v = lv_txt )->a( n = `core:require` v = lv_txt')).length === 0, 'framework attributes');
    // a name that is no literal either
    assert(unknown(app('        )->tag( `Button` )->a( n = lv_txt v = lv_txt')).length === 0, 'a name the reconstructor could not resolve');
    // an unknown control: unknown-control says it, its members are not known to be missing
    const ctl = checkAbapSource(app('        )->tag( `Buton` )->a( n = `texxt` v = lv_txt'), opts).findings.map((x) => x.type);
    assert(!ctl.includes('unknown-property'), `the members of an unknown control (${ctl.join()})`);
    // a member listed in `allow`
    const allowed = checkAbapSource(app('        )->tag( `Button` )->a( n = `texxt` v = lv_txt'), { ...opts, allow: ['sap.m.Button.texxt'] }).findings.filter((x) => x.type === 'unknown-property');
    assert(allowed.length === 0, `a member in allow (${allowed.length})`);
  });

  section('unknown member behind an unresolved value: member-deprecated reads the name as well', () => {
    // sap.m.Bar translucent is deprecated since 1.18.6 - written with a variable value
    const dep = checkAbapSource(app('        )->tag( `Bar` )->a( n = `translucent` v = lv_txt'), opts).findings.filter((x) => x.type === 'member-deprecated');
    assert(dep.length === 1 && dep[0].member === `translucent`, `a deprecated member with a variable value (${dep.map((x) => x.member).join() || 'none'})`);
  });
}
