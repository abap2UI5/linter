/*
 * builder-call-raises - the calls z2ui5_cl_ui5_view_builder refuses at run
 * time (its methods ele, name_check and attr_value raise): an a( ) with none
 * or with two of v, b and t, a namespace prefix with a colon, a prefixed
 * name beside a prefix, a name that is no XML name. From the 2026-12 review:
 * the reconstructor dropped the first as an "unparsed attribute call" note,
 * read the second as its `v`, and both gates were green on a class that
 * raises in main( ). See test/review/README.md for the harness.
 */
const frame = (chain, defs = '') =>
  'CLASS zcl_review_raises DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_text TYPE string.\n    DATA mv_flag TYPE abap_bool.\n'
  + defs + 'ENDCLASS.\n\n'
  + 'CLASS zcl_review_raises IMPLEMENTATION.\n\n  METHOD z2ui5_if_app~main.\n\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc`\n'
  + '        )->a( n = `xmlns`      v = `sap.m`\n'
  + '        )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`\n'
  + '        )->a( n = `xmlns:core` v = `sap.ui.core`\n'
  + '        )->ele( `Page`\n'
  + '          )->tag( n = `Icon` ns = `core`\n'
  + '          )->tag( `Input`\n'
  + '            )->a( n = `value` v = client->_bind_edit( mv_text )\n'
  + chain
  + '        )->end( ).\n\n'
  + '    client->view_display( view->stringify( ) ).\n\n  ENDMETHOD.\n\nENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource }) {
  const R = 'builder-call-raises';
  const of = (src) => checkAbapSource(src, { render: false, properties: true, minUi5: '1.120' }).findings.filter((x) => x.type === R);
  const kinds = (chain) => of(frame(chain)).map((x) => x.kind).join();
  const lineOf = (src, needle) => src.slice(0, src.indexOf(needle)).split('\n').length;

  section('builder-call-raises: an attribute takes exactly one of v, b and t', () => {
    assert(of(frame('')).length === 0, 'the frame is silent');
    const none = frame('            )->a( n = `visible` )\n');
    const f = of(none);
    assert(f.length === 1 && f[0].kind === 'no-value' && f[0].member === 'visible' && f[0].severity === 'error', `a( n ) alone (${f.length})`);
    assert(f[0]?.line === lineOf(none, ')->a( n = `visible` )'), 'on the call');
    assert(kinds('            )->a( `visible` )\n') === 'no-value', 'the positional form');
    assert(kinds('            )->a( n = `enabled` v = `true` b = mv_flag )\n') === 'two-values', 'a literal v beside b');
    assert(kinds('            )->a( n = `enabled` b = mv_flag t = mv_text )\n') === 'two-values', 'b beside t');
    assert(kinds('            )->a( n = `placeholder` v = client->_bind( mv_text ) t = mv_text )\n') === 'two-values', 'a client call beside t');
    // the builder tolerates an EMPTY v beside b or t - a value the source does not show is not judged
    assert(kinds('            )->a( n = `enabled` v = `` b = mv_flag )\n') === '', 'an empty v beside b is legal');
    assert(kinds('            )->a( n = `enabled` v = lv_maybe b = mv_flag )\n') === '', 'a variable may be empty');
    assert(kinds('            )->a( n = `enabled` b = mv_flag )\n') === '', 'one value');
    assert(kinds('            )->a( n = `placeholder` v = `` )\n') === '', 'a deliberately empty value');
  });

  section('builder-call-raises: the names and prefixes of an element', () => {
    assert(kinds('          )->tag( n = `Icon` ns = `core:` )\n') === 'ns-colon', 'a prefix with a colon');
    assert(kinds('          )->tag( n = `core:Icon` ns = `core` )\n') === 'name-prefix', 'a prefixed name beside a prefix');
    assert(kinds('          )->tag( `1Bad` )\n') === 'invalid-name', 'a name that starts with a digit');
    assert(kinds('          )->tag( `core:` )\n') === 'invalid-name', 'a trailing colon');
    assert(kinds('          )->tag( `a:b:c` )\n') === 'invalid-name', 'a second colon');
    assert(kinds('          )->tag( `My Control` )\n') === 'invalid-name', 'a blank in the name');
    assert(kinds('          )->tag( `core:Icon` )\n') === '', 'a prefixed name alone is the documented form');
    assert(kinds('          )->tag( lv_name )\n') === '', 'a name the source does not spell out');
  });
}
