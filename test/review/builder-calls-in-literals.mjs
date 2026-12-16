/*
 * A builder call inside a string literal is no builder call - for the
 * linear scanner (extractDocs( ) in lib/reconstruct-replay.mjs) as for the
 * handle-aware replay. Found 2026-12-14 while moving the routing count of
 * reconstructClass( ) onto the shared model (abap2UI5's backlog item
 * linter-reconstructor-onto-abap-model): the "prose is not code" section
 * stayed quiet only because the old count read the quoted example too and
 * sent the class to the replay. See test/review/README.md for the harness.
 */
const app = (prose) => 'CLASS zcl_bl DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\n\n'
  + 'CLASS zcl_bl IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(prose) = `' + prose + '`.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( `Page` )->tag( `Text` ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  const docs = (prose) => prepareAbap(app(prose)).docs.join(' | ');

  section('builder calls in literals: a quoted chain adds no document and no element', () => {
    const plain = docs('nothing to see');
    assert(plain === '<Page><Text/></Page>', `the class alone (${plain})`);
    const quoted = docs('write z2ui5_cl_ui5_view_builder=>factory( )->ele( ``Dialog`` )->stringify( ) instead');
    assert(quoted === plain, `a factory chain quoted in a literal (${quoted})`);
    const verb = docs('call ->tag( ``Button`` ) on the page');
    assert(verb === plain, `a builder verb quoted in a literal (${verb})`);
  });
}
