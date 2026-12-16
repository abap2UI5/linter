/*
 * The literal seeds of deriveModel( ) - `name = <literal>.`, the value an
 * attribute is rendered with (scalarSeeds( ) in lib/reconstruct.mjs) - and
 * the ones the start path gives on every path through it
 * (unconditionalSeeds( ), which decides enum-bound-to-conditional-field).
 * From abap2UI5's backlog item linter-reconstructor-onto-abap-model
 * (2026-12-16), the step "the seeds of deriveModel( )". See
 * test/review/README.md for the harness.
 *
 * The move onto the model is meant to change nothing: the sections on the
 * start path pass before and after it. The first section is a fix and fails
 * on the line reader before it.
 */
const app = (decl, main) => 'CLASS zcl_seed DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n' + decl + 'ENDCLASS.\n\n'
  + 'CLASS zcl_seed IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + main
  + '\n    client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page`\n      )->tag( `Text` )->a( n = `text` v = client->_bind( status ) )->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  const status = (main) => prepareAbap(app('    DATA status TYPE string.\n', main)).model.STATUS;

  /* A defect of the line reader: a line `name = <literal>.` that only ends
   * another statement - the last parameter of a CALL, the last condition of
   * a WHERE - was read as a write of an attribute of that name. */
  section('seeds: a parameter or a condition that ends another statement is no seed', () => {
    for (const [label, main] of [
      ['CALL METHOD … EXPORTING', '    CALL METHOD zcl_x=>run\n      EXPORTING\n        status = `Error`.'],
      ['CALL FUNCTION … EXCEPTIONS', "    CALL FUNCTION 'Z_RUN'\n      EXCEPTIONS\n        status = 1."],
      ['SELECT … WHERE', '    SELECT SINGLE * FROM ztab INTO @DATA(ls_row)\n      WHERE\n        status = `A`.'],
    ]) {
      const got = status(main);
      assert(got === '', `${label}: status stays initial (got ${JSON.stringify(got)})`);
    }
    assert(status('    status = `Ready`.') === 'Ready', 'an assignment of its own is a seed');
  });

  /* What the start path seeds on every path through it: a field seeded only
   * in some of them is reported as conditional (conditionalFields). */
  const initApp = (body) => 'CLASS zcl_seed DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA status TYPE string.\n    DATA mode TYPE string.\nENDCLASS.\n\n'
    + 'CLASS zcl_seed IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    IF client->check_on_init( ).\n' + body
    + '\n      client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page`\n        )->tag( `Text` )->a( n = `text` v = client->_bind( status ) )->stringify( ) ).\n    ENDIF.\n  ENDMETHOD.\nENDCLASS.\n';
  const conditional = (body) => prepareAbap(initApp(body)).conditionalFields.has('STATUS');

  section('seeds: a field the start path seeds on every path is no conditional field', () => {
    for (const [label, body] of [
      ['at the top level', '      status = `A`.'],
      ['in every arm of IF … ELSE', '      IF mode = `x`.\n        status = `A`.\n      ELSEIF mode = `y`.\n        status = `B`.\n      ELSE.\n        status = `C`.\n      ENDIF.'],
      ['in every arm of CASE … WHEN OTHERS, lower case', '      case mode.\n        when `x`.\n          status = `A`.\n        when others.\n          me->status = `B`.\n      endcase.'],
      ['in a TRY body', '      TRY.\n          status = `A`.\n        CATCH cx_root.\n      ENDTRY.'],
      ['in a SELECT SINGLE', '      SELECT SINGLE * FROM ztab INTO @DATA(ls_row).\n      status = `A`.'],
    ]) assert(!conditional(body), `${label}: not conditional`);
  });

  section('seeds: a field seeded only on some paths is a conditional field', () => {
    for (const [label, body] of [
      ['IF without ELSE', '      IF mode = `x`.\n        status = `A`.\n      ENDIF.'],
      ['an ELSE arm without it', '      IF mode = `x`.\n        status = `A`.\n      ELSE.\n        mode = `y`.\n      ENDIF.'],
      ['CASE without WHEN OTHERS', '      CASE mode.\n        WHEN `x`.\n          status = `A`.\n        WHEN `y`.\n          status = `B`.\n      ENDCASE.'],
      ['a LOOP', '      LOOP AT mt_rows INTO DATA(row).\n        status = `A`.\n      ENDLOOP.'],
      ['a DO', '      DO 3 TIMES.\n        status = `A`.\n      ENDDO.'],
      ['a CATCH arm', '      TRY.\n          mode = `x`.\n        CATCH cx_root.\n          status = `A`.\n      ENDTRY.'],
    ]) assert(conditional(body), `${label}: conditional`);
  });
}
