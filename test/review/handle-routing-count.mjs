/*
 * The count that chooses the reconstruction in reconstructClass( ) - the
 * linear scanner or the handle-aware replay - read per statement of the
 * shared model (handleCounts( ) in lib/reconstruct.mjs). From abap2UI5's
 * backlog item linter-reconstructor-onto-abap-model (2026-12-14), the
 * routing count left over from the step "assignment targets and handles".
 * See test/review/README.md for the harness.
 *
 * Meant to change nothing: these sections pass before and after, and the
 * corpus snapshots of both are byte-identical (scripts/corpus-snapshot.mjs).
 * What they hold: a handle captured once and built on in two statements
 * takes the handle-aware path, so the second statement is a sibling of the
 * first and not reparented into it - in every spelling of the head and the
 * statement.
 */
const app = (body) => 'CLASS zcl_hr DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\n\n'
  + 'CLASS zcl_hr IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + body
  + '\n    client->view_display( page->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  const docs = (body) => prepareAbap(app(body)).docs.join(' | ');
  const SIBLINGS = '<Page><Panel><Text/></Panel><Footer/></Page>';

  section('handle routing: one capture built on twice keeps the two statements siblings', () => {
    for (const [label, body] of [
      ['one statement per line', '    DATA(page) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` ).\n    page->ele( `Panel` )->tag( `Text` ).\n    page->tag( `Footer` ).'],
      ['two on one line', '    DATA(page) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` ).\n    page->ele( `Panel` )->tag( `Text` ). page->tag( `Footer` ).'],
      ['FINAL( ) and upper case', '    FINAL(PAGE) = Z2UI5_CL_UI5_VIEW_BUILDER=>FACTORY( )->ELE( `Page` ).\n    PAGE->ELE( `Panel` )->TAG( `Text` ).\n    PAGE->TAG( `Footer` ).'],
      ['the value on the next line', '    DATA(page) =\n      z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` ).\n    page->ele( `Panel` )->tag( `Text` ).\n    page->tag( `Footer` ).'],
    ]) {
      const got = docs(body);
      assert(got === SIBLINGS, `${label} (${got})`);
    }
  });
}
