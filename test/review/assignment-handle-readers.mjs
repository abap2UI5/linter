/*
 * The assignment targets and the builder handles of lib/reconstruct.mjs on
 * the shared model - from abap2UI5's backlog item
 * linter-reconstructor-onto-abap-model (2026-12-14), the step "assignment
 * targets and handles" of its roadmap entry. See test/review/README.md for
 * the harness.
 *
 * The target of an assignment (`DATA(x) =`, `FINAL(x) =`, `me->x =`,
 * `x =`, `x &&=`) is read from the statement's tokens by assignmentHead( ),
 * in the value resolver and in the handle replay (runStatements( )); the
 * handles a class holds in attributes are the model's attributes, and
 * whether a method hands one on is read from its tokens. On the corpora
 * the snapshots before and after are byte-identical
 * (scripts/corpus-snapshot.mjs). The one shape the old reader missed: a
 * chained `DATA: a TYPE REF TO …, b TYPE REF TO ….` declared only its first
 * name as a handle, so what another method built on the second was dropped
 * from the view without a word.
 */
const views = (prepareAbap, src) => prepareAbap(src).docs.map((x) => x.replace(/\s+/g, ' ')).join(' | ');

const held = (decl) => 'CLASS zcl_ah DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n  PRIVATE SECTION.\n'
  + decl + '\n    METHODS build.\n    METHODS fill.\nENDCLASS.\n\nCLASS zcl_ah IMPLEMENTATION.\n'
  + '  METHOD build.\n    mo_view = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    mo_page = mo_view->ele( `Page` ).\n  ENDMETHOD.\n'
  + '  METHOD fill.\n    mo_page->tag( `Button` )->a( n = `text` v = `Go` ).\n  ENDMETHOD.\n'
  + '  METHOD z2ui5_if_app~main.\n    build( ).\n    fill( ).\n    client->view_display( mo_view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

const app = (body) => 'CLASS zcl_at DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_t TYPE string.\nENDCLASS.\n\n'
  + 'CLASS zcl_at IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + body
  + '\n    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  section('handles: every name of a chained DATA typed as the builder is a handle attribute', () => {
    const one = views(prepareAbap, held('    DATA mo_view TYPE REF TO z2ui5_cl_ui5_view_builder.\n    DATA mo_page TYPE REF TO z2ui5_cl_ui5_view_builder.'));
    assert(one.includes('<Button text="Go"/>'), `two DATA statements (${one})`);
    const chained = views(prepareAbap, held('    DATA: mo_view TYPE REF TO z2ui5_cl_ui5_view_builder,\n          mo_page TYPE REF TO z2ui5_cl_ui5_view_builder.'));
    assert(chained.includes('<Button text="Go"/>'), `one chained DATA (${chained})`);
  });

  section('assignment targets: every spelling of the head opens or captures a handle', () => {
    for (const [label, body] of [
      ['DATA( )', '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n    DATA(page) = view->ele( `Page` ).\n    page->tag( `Button` ).'],
      ['FINAL( )', '    FINAL(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n    FINAL(page) = view->ele( `Page` ).\n    page->tag( `Button` ).'],
      ['upper case', '    DATA(VIEW) = Z2UI5_CL_UI5_VIEW_BUILDER=>FACTORY( ).\n    DATA(PAGE) = VIEW->ELE( `Page` ).\n    PAGE->TAG( `Button` ).'],
    ]) {
      const got = views(prepareAbap, app(body));
      assert(got === '<Page><Button/></Page>', `${label} (${got})`);
    }
  });

  section('assignment targets: a literal is the value until a write that is none', () => {
    const lit = views(prepareAbap, app('    mv_t = `Hello`.\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n    view->ele( `Page` )->a( n = `title` v = mv_t ).'));
    assert(lit === '<Page title="Hello"/>', `a literal (${lit})`);
    const own = views(prepareAbap, app('    me->mv_t = `Hello`.\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n    view->ele( `Page` )->a( n = `title` v = mv_t ).'));
    assert(own === '<Page title="Hello"/>', `through me-> (${own})`);
    const appended = views(prepareAbap, app('    mv_t = `Hel`.\n    mv_t &&= `lo`.\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n    view->ele( `Page` )->a( n = `title` v = mv_t ).'));
    assert(!appended.includes('title="Hel"'), `&&= is a write that is no literal (${appended})`);
  });
}
