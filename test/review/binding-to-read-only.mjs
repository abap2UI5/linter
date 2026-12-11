/*
 * binding-to-read-only - an editable property bound to a READ-ONLY attribute,
 * from abap2UI5's backlog item linter-binding-to-read-only-attribute
 * (2026-12-11). See test/review/README.md for the harness.
 *
 * READ-ONLY lets every other class read the attribute and only its own class
 * write it. The framework writes what the user entered back from outside
 * the class: since abap2UI5 #3129 the write is skipped and traced, before it
 * was MOVE_TO_LIT_NOTALLOWED_NODATA. The transpiled runtime knows no write
 * protection, so every test without a system passes.
 */
const RULE = 'binding-to-read-only';
const app = (decl, chain) => 'CLASS zcl_ro DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n' + decl
  + 'ENDCLASS.\n\nCLASS zcl_ro IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
const RO = '    DATA mv_ro TYPE string READ-ONLY.\n    DATA mv_flag TYPE abap_bool READ-ONLY.\n    DATA mv_idx TYPE i READ-ONLY.\n';

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const of = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.control}.${x.member}:${x.value}`).join() || 'none';

  section('binding-to-read-only: an editable property bound to a READ-ONLY attribute', () => {
    const input = of(app(RO, '        )->tag( `Input` )->a( n = `value` v = client->_bind( mv_ro )'));
    assert(input.length === 1 && input[0].control === 'sap.m.Input' && input[0].member === 'value' && input[0].value === 'mv_ro', `an Input value (${show(input)})`);
    assert(/READ-ONLY/.test(input[0]?.message ?? ''), 'the message names READ-ONLY');
    const src = app(RO, '        )->tag( `Input` )->a( n = `value` v = client->_bind( mv_ro )');
    const line = src.split('\n').findIndex((l) => l.includes('_bind( mv_ro )')) + 1;
    assert(input[0]?.line === line, `at the attribute (${input[0]?.line}, want ${line})`);
    const shapes = [
      ['CheckBox', 'selected', 'mv_flag'],
      ['Switch', 'state', 'mv_flag'],
      ['ToggleButton', 'pressed', 'mv_flag'],
      ['Select', 'selectedKey', 'mv_ro'],
      ['RadioButtonGroup', 'selectedIndex', 'mv_idx'],
      ['TextArea', 'value', 'mv_ro'],
      ['DatePicker', 'value', 'mv_ro'],
    ];
    for (const [ctl, prop, attr] of shapes) {
      const got = of(app(RO, `        )->tag( \`${ctl}\` )->a( n = \`${prop}\` v = client->_bind( ${attr} )`));
      assert(got.length === 1 && got[0].member === prop, `${ctl} ${prop} (${show(got)})`);
    }
    // a chained declaration, a component of a READ-ONLY structure
    const chained = of(app('    DATA: mv_a TYPE string,\n          mv_b TYPE string READ-ONLY.\n', '        )->tag( `Input` )->a( n = `value` v = client->_bind( mv_b )'));
    assert(chained.length === 1, `a chained declaration (${show(chained)})`);
    const comp = of(app('    TYPES: BEGIN OF ty_s, name TYPE string, END OF ty_s.\n    DATA ms_x TYPE ty_s READ-ONLY.\n', '        )->tag( `Input` )->a( n = `value` v = client->_bind( ms_x-name )'));
    assert(comp.length === 1 && comp[0].value === 'ms_x', `a component of a READ-ONLY structure (${show(comp)})`);
    const lower = of(app(RO.replace('READ-ONLY', 'read-only'), '        )->tag( `Input` )->a( n = `value` v = client->_bind( MV_RO )'));
    assert(lower.length === 1, `any case (${show(lower)})`);
  });

  section('binding-to-read-only: what is not reported', () => {
    const none = (decl, chain, why) => {
      const got = of(app(decl, chain));
      assert(got.length === 0, `${why} (${show(got)})`);
    };
    none(RO, '        )->tag( `Title` )->a( n = `text` v = client->_bind( mv_ro ) )->tag( `Button` )->a( n = `text` v = client->_bind( mv_ro )', 'a display property');
    none(RO, '        )->tag( `Input` )->a( n = `visible` v = client->_bind( mv_flag ) )->a( n = `enabled` v = client->_bind( mv_flag )', 'visible and enabled of an input');
    none(RO, '        )->tag( `ObjectStatus` )->a( n = `state` v = client->_bind( mv_ro )', 'the state of an ObjectStatus: a display property');
    none('    TYPES: BEGIN OF ty_s, name TYPE string, END OF ty_s.\n    DATA ms_x TYPE ty_s READ-ONLY.\n', '        )->tag( `Text` )->a( n = `text` v = client->_bind( ms_x-name )', 'a component of a READ-ONLY structure on a display property');
    none('    DATA mv_rw TYPE string.\n', '        )->tag( `Input` )->a( n = `value` v = client->_bind( mv_rw )', 'an attribute without READ-ONLY');
    none(RO, '        )->tag( `Input` )->a( n = `value` v = client->_bind( mv_ro ) )->a( n = `editable` v = `false`', 'a literal editable="false"');
    none(RO, '        )->tag( `CheckBox` )->a( n = `selected` v = client->_bind( mv_flag ) )->a( n = `enabled` v = `false`', 'a literal enabled="false"');
    none('    DATA mr_x TYPE REF TO data READ-ONLY.\n', '        )->tag( `Input` )->a( n = `value` v = client->_bind( mr_x->* )', 'an attribute behind a data reference');
    none('', '        )->tag( `Input` )->a( n = `value` v = client->_bind( mv_inherited )', 'an attribute this source does not declare');
  });
}
