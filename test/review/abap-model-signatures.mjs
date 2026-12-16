/*
 * The method signatures the shared model reads (lib/abap-model.mjs,
 * signaturesOf( )), which the value resolver in lib/reconstruct-resolve.mjs now takes
 * its parameters and their DEFAULT values from instead of a regex of its own.
 *
 * Two defects surfaced when the resolver moved onto the model (2026-11):
 * a DEFAULT ended the block of its direction, so every parameter behind it
 * was nobody's parameter; and a parameter called `type` made the name of the
 * type before it (`page TYPE REF TO zcl_x type TYPE string`) a parameter.
 */
import { abapModel } from '../../lib/abap-model.mjs';

export default function ({ section, assert, checkAbapSource }) {
  const params = (methods) => abapModel(`CLASS zcl_s DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    ${methods}\nENDCLASS.\nCLASS zcl_s IMPLEMENTATION.\nENDCLASS.\n`)
    .signature('m')?.params.map((p) => `${p.name}:${p.type}${p.default !== undefined ? `=${p.default}` : ''}`).join(' ');

  section('abap-model: a DEFAULT does not end the parameters of its direction', () => {
    const got = params('METHODS m IMPORTING a TYPE string DEFAULT `Save` b TYPE i OPTIONAL c TYPE abap_bool DEFAULT abap_true d TYPE i DEFAULT zcl_k=>c_one RETURNING VALUE(r) TYPE string.');
    assert(got === 'a:string=`Save` b:i c:abap_bool=abap_true d:i=zcl_k=>c_one r:string',
      `every parameter, each with the DEFAULT it declares, as written (${got})`);
  });

  section('abap-model: a parameter called type is a parameter, the type before it a type', () => {
    const got = params('METHODS m IMPORTING page TYPE REF TO z2ui5_cl_ui5_view_builder type TYPE string text TYPE STANDARD TABLE OF string WITH EMPTY KEY.');
    assert(got === 'page:ref to z2ui5_cl_ui5_view_builder type:string text:standard table of string with empty key',
      `the name behind REF TO / TABLE OF is the type's (${got})`);
  });

  section('reconstruct: a helper parameter with a DEFAULT behind another resolves to it', () => {
    const src = 'CLASS zcl_d DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
      + '    METHODS add IMPORTING page TYPE REF TO z2ui5_cl_ui5_view_builder text TYPE string DEFAULT `Save` type TYPE string DEFAULT `Emphasized`.\n'
      + 'ENDCLASS.\nCLASS zcl_d IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
      + '    DATA(page) = z2ui5_cl_ui5_view_builder=>factory( )->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page` ).\n'
      + '    add( page = page ).\n'
      + '    client->view_display( page->stringify( ) ).\n  ENDMETHOD.\n'
      + '  METHOD add.\n    page->tag( `Button` )->a( n = `text` v = text )->a( n = `type` v = type ).\n  ENDMETHOD.\nENDCLASS.\n';
    const button = (checkAbapSource(src, { render: false }).docs.join('').match(/<Button[^>]*\/>/) ?? [''])[0];
    assert(/text="Save"/.test(button) && /type="Emphasized"/.test(button),
      `both defaults reach the view, the second behind the first (${button})`);
  });
}
