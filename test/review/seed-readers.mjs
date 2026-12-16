/*
 * The literal seeds of deriveModel( ) - `name = <literal>.`, the value an
 * attribute is rendered with (scalarSeeds( ) in lib/reconstruct.mjs) - and
 * the ones the start path gives on every path through it
 * (unconditionalSeeds( ), which decides enum-bound-to-conditional-field).
 * From abap2UI5's backlog item linter-reconstructor-onto-abap-model
 * (2026-12-16), the step "the seeds of deriveModel( )". See
 * test/review/README.md for the harness.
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
}
