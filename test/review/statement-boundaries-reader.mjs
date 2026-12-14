/*
 * The statement boundaries of lib/reconstruct.mjs on the shared model -
 * from abap2UI5's backlog item linter-reconstructor-onto-abap-model
 * (2026-12-14), the step "statement and chain boundaries" of its roadmap
 * entry. See test/review/README.md for the harness.
 *
 * The value resolver (makeResolver( )), the chain replay (extractDocs( )),
 * the helper readers (parseHelpers( ), builderHelpersOf( )) and the
 * statement runner read statements from statementSpans( ) of
 * lib/abap-model.mjs instead of splitStatements( ) of lib/abap.mjs. On a
 * class that compiles both give the same list (the corpus snapshots of
 * both readers are byte-identical, scripts/corpus-snapshot.mjs); on a class
 * with a `)` too many the old one ran every statement behind it into one,
 * up to the end of the class.
 */
const app = (otherBody) => 'CLASS zcl_sb DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    DATA mv_title TYPE string.\n  PRIVATE SECTION.\n    METHODS other.\nENDCLASS.\n\n'
  + 'CLASS zcl_sb IMPLEMENTATION.\n  METHOD other.\n' + otherBody + '\n  ENDMETHOD.\n'
  + '  METHOD z2ui5_if_app~main.\n    mv_title = `Hello`.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `Page` )->a( n = `title` v = |{ mv_title }| ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  const docs = (src) => prepareAbap(src).docs.join('\n');

  section('statement boundaries: a value written behind a chain with a ) too many is still read', () => {
    const balanced = docs(app('    DATA(v2) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` ).'));
    assert(balanced === '<Page title="Hello"/>', `balanced (${balanced})`);
    const stray = docs(app('    DATA(v2) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` ) ).'));
    assert(stray === '<Page title="Hello"/>', `one ) too many in another method (${stray})`);
  });

  section('statement boundaries: a period inside a literal or a parenthesis ends nothing', () => {
    const src = app('    DATA(v2) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` ).')
      .replace('mv_title = `Hello`.', 'mv_title = `a.b. c`.');
    const got = docs(src);
    assert(got === '<Page title="a.b. c"/>', `a period in a literal (${got})`);
  });
}
