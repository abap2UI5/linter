/*
 * data-reference-below-app-attribute - a REF TO data the framework does not
 * dissolve, from abap2UI5's backlog item
 * linter-data-reference-below-app-attribute (2026-12-01). See
 * test/review/README.md for the harness.
 *
 * abap2UI5 turns the REF TO data that are PUBLIC attributes of the app into
 * S-RTTI before the draft is written. One in a component of a structure or of
 * a table line of an app attribute, or an instance attribute of another
 * class the app keeps an object of, goes into CALL TRANSFORMATION as it is
 * and is refused when it points to data of a type without a name.
 */
import { classIndexOf } from '../../lib/guide-rules.mjs';

const RULE = 'data-reference-below-app-attribute';
const app = (decl, { name = 'zcl_dr_app', intf = true, types = '', head = '' } = {}) =>
  `CLASS ${name} DEFINITION PUBLIC${head}.\n  PUBLIC SECTION.\n`
  + (intf ? '    INTERFACES z2ui5_if_app.\n' : '')
  + types + decl
  + `ENDCLASS.\n\nCLASS ${name} IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n`
  + '    client->view_display( view->ele( `Page` )->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
const KEPT = '    TYPES:\n      BEGIN OF ty_s_kept,\n        name  TYPE string,\n        value TYPE REF TO data,\n      END OF ty_s_kept,\n'
  + '      ty_t_kept TYPE STANDARD TABLE OF ty_s_kept WITH EMPTY KEY.\n';
const helper = (name, decl, intf = '    INTERFACES if_serializable_object.\n') =>
  `CLASS ${name} DEFINITION PUBLIC.\n  PUBLIC SECTION.\n${intf}${decl}ENDCLASS.\n\nCLASS ${name} IMPLEMENTATION.\nENDCLASS.\n`;

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const of = (src, others = []) => checkAbapSource(src, { ...opts, classIndex: classIndexOf([src, ...others]) }).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.member}:${x.value}`).join() || 'none';

  section('data-reference-below-app-attribute: a component of a structure or a table line of an app attribute', () => {
    const tab = of(app('    DATA mt_kept TYPE STANDARD TABLE OF ty_s_kept WITH EMPTY KEY.\n', { types: KEPT }));
    assert(tab.length === 1 && tab[0].member === 'mt_kept' && tab[0].value === 'value', `a line of an inline table type (${show(tab)})`);
    assert(/S-RTTI|asXML/.test(tab[0]?.message ?? ''), 'the message names the remedy');
    const named = of(app('    DATA mt_kept TYPE ty_t_kept.\n', { types: KEPT }));
    assert(named.length === 1 && named[0].value === 'value', `a line of a named table type (${show(named)})`);
    const struct = of(app('  PRIVATE SECTION.\n    DATA ms_kept TYPE ty_s_kept.\n', { types: KEPT }));
    assert(struct.length === 1 && struct[0].member === 'ms_kept' && /PRIVATE/.test(struct[0].message ?? ''), `a component of a PRIVATE structure (${show(struct)})`);
    const deep = of(app('    DATA ms_deep TYPE ty_s_deep.\n', { types: '    TYPES:\n      BEGIN OF ty_s_deep,\n        BEGIN OF inner,\n          t TYPE ty_t_kept,\n        END OF inner,\n      END OF ty_s_deep.\n' + KEPT }));
    assert(deep.length === 1 && deep[0].value === 'inner-t-value', `any depth of nesting (${show(deep)})`);
    const inline = of(app('  PROTECTED SECTION.\n    DATA: BEGIN OF ms_sel,\n            name TYPE string,\n            r    TYPE REF TO data,\n          END OF ms_sel.\n'));
    assert(inline.length === 1 && inline[0].member === 'ms_sel' && inline[0].value === 'r', `an inline structure, PROTECTED (${show(inline)})`);
    const refs = of(app('    DATA mt_refs TYPE STANDARD TABLE OF REF TO data WITH EMPTY KEY.\n'));
    assert(refs.length === 1 && refs[0].member === 'mt_refs', `a table of data references (${show(refs)})`);
    // a type of another class of the run
    const types = helper('zcl_dr_types', KEPT, '');
    const borrowed = of(app('    DATA mt_kept TYPE zcl_dr_types=>ty_t_kept.\n'), [types]);
    assert(borrowed.length === 1 && borrowed[0].value === 'value', `a table type of another class of the run (${show(borrowed)})`);
  });

  section('data-reference-below-app-attribute: an instance attribute of an object the app holds', () => {
    const grid = helper('zcl_dr_grid', '    DATA mr_outtab TYPE REF TO data.\n  PRIVATE SECTION.\n    DATA mr_fcat TYPE REF TO data.\n');
    const held = of(app('    DATA mo_grid TYPE REF TO zcl_dr_grid.\n'), [grid]);
    assert(held.length === 1 && held[0].member === 'mo_grid' && held[0].value === 'zcl_dr_grid->mr_fcat',
      `the PRIVATE REF TO data of the held class - its PUBLIC one is dissolved (${show(held)})`);
    // the app keeps the object in a non-public attribute: none of it is dissolved
    const hidden = of(app('  PRIVATE SECTION.\n    DATA mo_grid TYPE REF TO zcl_dr_grid.\n'), [grid]);
    assert(hidden.length === 2 && /PRIVATE/.test(hidden[0].message ?? ''), `every REF TO data of an object behind a PRIVATE attribute (${show(hidden)})`);
    // an attribute of its superclass is part of the object
    const sub = helper('zcl_dr_sub', '', '').replace('DEFINITION PUBLIC', 'DEFINITION PUBLIC INHERITING FROM zcl_dr_grid');
    const inherited = of(app('    DATA mo_grid TYPE REF TO zcl_dr_sub.\n'), [sub, grid]);
    assert(inherited.length === 1 && inherited[0].value === 'zcl_dr_grid->mr_fcat', `the held class's superclass (${show(inherited)})`);
  });

  section('data-reference-below-app-attribute: what is not reported', () => {
    assert(of(app('    DATA mr_data TYPE REF TO data.\n')).length === 0, 'a PUBLIC REF TO data of the app: the framework dissolves it');
    assert(of(app('  PRIVATE SECTION.\n    DATA mr_data TYPE REF TO data.\n')).length === 0, 'a PRIVATE one is nonpublic-data-reference\'s');
    assert(of(app('    DATA mv TYPE string.\n', { types: KEPT })).length === 0, 'a type no attribute uses');
    // the dissolve walk follows PUBLIC structures and the PUBLIC attributes of a held object
    assert(of(app('    DATA ms_kept TYPE ty_s_kept.\n', { types: KEPT })).length === 0, 'a component of a PUBLIC structure (diss_struc)');
    assert(of(app('    DATA: BEGIN OF ms_sel,\n            r TYPE REF TO data,\n          END OF ms_sel.\n')).length === 0, 'a component of a PUBLIC inline structure');
    assert(of(app('    DATA mo_grid TYPE REF TO zcl_dr_grid.\n'), [helper('zcl_dr_grid', '    DATA mr_outtab TYPE REF TO data.\n')]).length === 0, 'a PUBLIC REF TO data of an object a PUBLIC attribute holds (diss_oref)');
    assert(of(app('    CLASS-DATA st_kept TYPE ty_t_kept.\n', { types: KEPT })).length === 0, 'CLASS-DATA');
    const typed = '    TYPES:\n      BEGIN OF ty_s_row,\n        r TYPE REF TO ty_s_x,\n        s TYPE REF TO string,\n      END OF ty_s_row.\n'
      + '    TYPES: BEGIN OF ty_s_x, a TYPE string, END OF ty_s_x.\n';
    assert(of(app('    DATA mt TYPE STANDARD TABLE OF ty_s_row WITH EMPTY KEY.\n', { types: typed })).length === 0, 'a typed data reference');
    assert(of(app('    DATA mt_kept TYPE ty_t_kept.\n', { types: KEPT, intf: false })).length === 0, 'a class that is no app');
    assert(of(app('    DATA mt TYPE zcl_unknown=>ty_t_rows.\n    DATA ms TYPE zs_ddic.\n')).length === 0, 'a type this run does not show');
    // a PRIVATE one, which would be reported if the object were judged
    const grid = (intf) => helper('zcl_dr_grid', '  PRIVATE SECTION.\n    DATA mr_outtab TYPE REF TO data.\n', intf);
    assert(of(app('    DATA mo_grid TYPE REF TO zcl_dr_grid.\n'), [grid('')]).length === 0, 'a held class without if_serializable_object (it is not written at all: nonserializable-attribute)');
    assert(of(app('    DATA mo_grid TYPE REF TO zcl_dr_other.\n'), [grid()]).length === 0, 'a class no app holds');
    assert(of(app('    DATA mo_grid TYPE REF TO zcl_dr_grid.\n')).length === 0, 'a held class the run does not hold');
    assert(of(app('    CLASS-DATA so_grid TYPE REF TO zcl_dr_grid.\n'), [grid()]).length === 0, 'a held class in CLASS-DATA');
    const local = app('    DATA mv TYPE string.\n', { types: KEPT }).replace('    DATA(view)', '    DATA lt_kept TYPE ty_t_kept.\n    DATA(view)');
    assert(of(local).length === 0, 'a local variable');
  });
}
