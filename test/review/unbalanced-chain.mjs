/*
 * The findings behind an unbalanced builder chain - from abap2UI5's backlog
 * item linter-findings-behind-unbalanced-chain (2026-12-10). See
 * test/review/README.md for the harness.
 *
 * One `)` too many at the end of a chain is chain-unbalanced-parens, whose
 * message says the statement reader runs the chain into the statement
 * behind it and no other rule judges the class. unknown-builder-method
 * judged it all the same: every client-> call behind the chain, up to the
 * end of the method, was "no method of z2ui5_cl_ui5_view_builder".
 */
import { scalesLinearly } from '../timing.mjs';

const app = (chainEnd, { other = '' } = {}) => 'CLASS zcl_ub DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + 'ENDCLASS.\n\nCLASS zcl_ub IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    IF client->check_on_init( ).\n'
  + '      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(\n'
  + '          )->ele( n = `View` ns = `mvc`\n'
  + '              )->a( n = `xmlns` v = `sap.m`\n'
  + '              )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
  + '              )->ele( `Page`\n'
  + '                  )->tag( `Button`\n'
  + '                      )->a( n = `text`   v = `Go`\n'
  + `                      )->a( n = \`press\`  v = client->_event( \`GO\` ) ${chainEnd}.\n`
  + '      client->view_display( view->stringify( ) ).\n'
  + '    ENDIF.\n'
  + '    IF client->check_on_event( `GO` ).\n'
  + '      client->nav_app_leave( ).\n'
  + '    ENDIF.\n'
  + '  ENDMETHOD.\n' + other + 'ENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const types = (src) => checkAbapSource(src, opts).findings.map((x) => x.type);
  const ubm = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === 'unknown-builder-method').map((x) => x.member);

  section('unbalanced chain: the statements behind it are no builder calls', () => {
    const src = app(') )');
    const got = types(src);
    assert(got.includes('chain-unbalanced-parens'), `the chain is reported (${got.join()})`);
    assert(!got.includes('unknown-builder-method'), `and the calls behind it are not (${ubm(src).join() || 'none'})`);
    // the source-side rules that read no chain judge as they do for the balanced class
    const balanced = types(app(')')).filter((t) => t !== 'chain-unbalanced-parens').sort().join();
    const rest = got.filter((t) => t !== 'chain-unbalanced-parens').sort().join();
    assert(rest === balanced, `the other findings are the balanced class's (${rest} / ${balanced})`);
  });

  section('unbalanced chain: what is still judged', () => {
    // a real per-control call in the unbalanced chain itself, before the stray paren
    const own = ubm(app(') )').replace(')->tag( `Button`', ')->button( '));
    assert(own.join() === 'button', `a call of the chain's own before the stray ) (${own.join() || 'none'})`);
    // a second, balanced chain in another method
    const other = '  METHOD other.\n    DATA(v2) = z2ui5_cl_ui5_view_builder=>factory( )->page( ).\n  ENDMETHOD.\n';
    const second = ubm(app(') )', { other }));
    assert(second.join() === 'page', `a balanced chain in another method (${second.join() || 'none'})`);
    // a balanced chain hides nothing
    assert(ubm(app(')').replace(')->tag( `Button`', ')->button( ')).join() === 'button', 'a balanced chain with a wrong call');
  });

  section('unbalanced chain: many chains with one ) too many - linear', () => {
    /* Re-reading the rest of the class at every stray paren was quadratic:
     * 8,000 such chains took 34 s. */
    const stray = (k) => 'CLASS zcl_q DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv TYPE string.\nENDCLASS.\n'
      + 'CLASS zcl_q IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
      + Array(k).fill('    view->tag( `Input` )->a( n = `value` v = client->_bind( mv ) ) ).').join('\n')
      + '\n    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
    const run = scalesLinearly(stray, (src) => checkAbapSource(src, opts), 500);
    assert(run.ok, `linear (${run.small} ms -> ${run.big} ms)`);
  });
}
