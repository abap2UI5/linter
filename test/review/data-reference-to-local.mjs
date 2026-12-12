/*
 * An app attribute given a data reference to a variable of the method:
 * rule data-reference-to-local. Added 2026-12.
 *
 * The occasion: `mr_data = REF #( lt_result )` was proposed in a method to
 * avoid copying a table into a public attribute. lt_result is a local of the
 * method - the reference is invalid once the method returns, and the draft
 * cannot carry it across the roundtrip. binding-to-local,
 * data-reference-below-app-attribute and nonpublic-data-reference judge a
 * _bind( ) and the TYPES of the attributes; none of them reads what a
 * reference is pointed at.
 */
import fs from 'fs';

const RULE = 'data-reference-to-local';

export default function ({ section, assert, f, checkAbapSource }) {
  const hits = (src, opts = {}) => checkAbapSource(src, { render: false, ...opts }).findings.filter((x) => x.type === RULE);
  const app = (decl, body, { iface = true, sig = '' } = {}) => `CLASS zcl_r DEFINITION PUBLIC.\n  PUBLIC SECTION.\n${iface ? '    INTERFACES z2ui5_if_app.\n' : ''}`
    + `    DATA mr_data TYPE REF TO data.\n    DATA mt_rows TYPE string_table.\n    METHODS m${sig}.\nENDCLASS.\n\n`
    + `CLASS zcl_r IMPLEMENTATION.\n${iface ? '  METHOD z2ui5_if_app~main.\n  ENDMETHOD.\n' : ''}  METHOD m.\n${decl ? `    ${decl}\n` : ''}    ${body}\n  ENDMETHOD.\nENDCLASS.\n`;

  section('data-reference-to-local: the fixture', () => {
    const found = hits(fs.readFileSync(f('reftolocal.clas.abap'), 'utf8'));
    const got = found.map((x) => `${x.line}:${x.value}<-${x.member}`).join(' ');
    assert(got === '36:mr_data<-lt_result 37:mr_row<-lt_clients 38:mr_row<-lt_result 40:gr_kept<-<row> 51:mr_data<-it_copy',
      `REF #( ), GET REFERENCE OF … INTO me->, a table line, a field symbol over a local into CLASS-DATA, a VALUE( ) parameter (${got})`);
    assert(found.every((x) => x.severity === 'warning'), 'warnings');
    assert(/points into lt_result/.test(found[3].message), 'the field symbol says what it points into');
  });

  section('data-reference-to-local: every spelling of the reference', () => {
    assert(hits(app('DATA lt TYPE string_table.', 'mr_data = REF #( lt ).')).length === 1, 'REF #( )');
    assert(hits(app('DATA lt TYPE string_table.', 'mr_data = REF string_table( lt ).')).length === 1, 'REF type( )');
    assert(hits(app('DATA ls TYPE string_table.', 'me->mr_data = REF #( ls[ 1 ] ).')).length === 1, 'me->, a table expression');
    assert(hits(app('', 'DATA(lt) = mt_rows. mr_data = REF #( lt ).')).length === 1, 'an inline DATA( )');
    assert(hits(app('', 'FINAL(lt) = mt_rows. GET REFERENCE OF lt INTO mr_data.')).length === 1, 'an inline FINAL( ), GET REFERENCE');
    assert(hits(app('DATA lt TYPE string_table.', 'READ TABLE lt INDEX 1 ASSIGNING FIELD-SYMBOL(<r>). mr_data = REF #( <r> ).')).length === 1, 'a field symbol from READ TABLE');
    assert(hits(app('', 'mr_data = REF #( result ).', { sig: ' RETURNING VALUE(result) TYPE string_table' })).length === 1, 'the RETURNING parameter');
    assert(hits(app('data LT type STRING_TABLE.', 'MR_DATA = ref #( LT ).')).length === 1, 'any case');
  });

  section('data-reference-to-local: not reported', () => {
    assert(hits(app('', 'mr_data = REF #( mt_rows ).')).length === 0, 'another attribute: supported aliasing');
    assert(hits(app('STATICS st TYPE string_table.', 'mr_data = REF #( st ).')).length === 0, 'STATICS outlive the call');
    assert(hits(app('', 'mr_data = REF #( it ).', { sig: ' IMPORTING it TYPE string_table' })).length === 0, 'a parameter by reference: the caller\'s data');
    assert(hits(app('DATA lt TYPE string_table.', 'mr_data = NEW string_table( lt ).')).length === 0, 'NEW: the heap');
    assert(hits(app('DATA lt TYPE string_table.', 'CREATE DATA mr_data LIKE lt.')).length === 0, 'CREATE DATA: the heap');
    assert(hits(app('DATA lt TYPE string_table. DATA lr TYPE REF TO data.', 'lr = REF #( lt ).')).length === 0, 'a local reference to a local');
    assert(hits(app('DATA lt TYPE string_table.', 'ASSIGN mt_rows[ 1 ] TO FIELD-SYMBOL(<r>). LOOP AT lt ASSIGNING <r>. ENDLOOP. mr_data = REF #( <r> ).')).length === 0,
      'a field symbol that also points into an attribute');
    assert(hits(app('DATA lt TYPE string_table.', 'mr_data = REF #( lt ).', { iface: false }), { allClasses: true }).length === 0, 'a class that is no app');
  });
}
