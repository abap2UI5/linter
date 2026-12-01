/*
 * Who owns the app's URL hash: hash-write-without-listener (a hash_set( )
 * in an app that registered no listener), hash-mode-conflict (two of the
 * three mutually exclusive claims) and server-action-wired-in-view (a
 * constant the SERVER consumes, wired where the browser dispatches). From the
 * 2026-12 review of the client API against the rules: z2ui5_if_client
 * documents all three, the frontend only logs them, and no rule read
 * hash_set( ), hash_replace( ) or app_state_set_active( ) at all. See
 * test/review/README.md for the harness.
 */
const CS = 'z2ui5_if_client=>cs_event-';

const frame = ({ main = '', attrs = '', inherits = '' } = {}) =>
  `CLASS zcl_review_hash DEFINITION PUBLIC${inherits}.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_text TYPE string.\nENDCLASS.\n\n`
  + 'CLASS zcl_review_hash IMPLEMENTATION.\n\n  METHOD z2ui5_if_app~main.\n\n'
  + main
  + '\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc`\n'
  + '        )->a( n = `xmlns`     v = `sap.m`\n'
  + '        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
  + '        )->ele( `Page`\n'
  + '          )->tag( `Button`\n'
  + '            )->a( n = `text` v = client->_bind( mv_text )\n'
  + attrs
  + '        )->end( ).\n\n'
  + '    client->view_display( view->stringify( ) ).\n\n  ENDMETHOD.\n\nENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource }) {
  const judge = (src) => checkAbapSource(src, { render: false, properties: true, minUi5: '1.120' }).findings;
  const of = (src, type) => judge(src).filter((x) => x.type === type);
  const lineOf = (src, needle) => src.slice(0, src.indexOf(needle)).split('\n').length;
  const listen = `    client->follow_up_action( val = ${CS}hash_attach_changed t_arg = VALUE #( ( \`HASH_CHANGED\` ) ) ).\n`
    + '    IF client->check_on_event( `HASH_CHANGED` ).\n    ENDIF.\n';

  section('hash ownership: the frame is clean', () => {
    const noise = judge(frame()).map((x) => x.type);
    assert(noise.length === 0, `the frame reports nothing on its own (${noise.join(', ') || 'none'})`);
  });

  section('hash-write-without-listener: a write needs the app to own the hash', () => {
    const W = 'hash-write-without-listener';
    const bare = frame({ main: '    client->hash_set( `/Detail` ).\n' });
    const f = of(bare, W);
    assert(f.length === 1 && f[0].severity === 'warning', `hash_set( ) without a listener (${f.length})`);
    assert(f[0]?.line === lineOf(bare, 'client->hash_set'), 'on the write');
    assert(/hash_attach_changed/.test(f[0]?.message ?? ''), 'the message names the listener');
    assert(of(frame({ main: '    client->hash_replace( `/Detail` ).\n' }), W).length === 1, 'hash_replace( ) too');
    assert(of(frame({ main: `    client->follow_up_action( val = ${CS}hash_set t_arg = VALUE #( ( \`/Detail\` ) ) ).\n` }), W).length === 1, 'and the constant in a follow_up_action( )');
    const twice = frame({ main: '    client->hash_set( `/A` ).\n    client->hash_replace( `/B` ).\n' });
    assert(of(twice, W).length === 1, 'once per class, at the first write');
    const routed = of(frame({ main: `    client->follow_up_action( ${CS}hash_routing ).\n    client->hash_set( \`/Detail\` ).\n` }), W);
    assert(routed.length === 1 && /router/.test(routed[0].message), `under hash_routing the hash is the router's (${routed[0]?.message})`);
    // what is not reported
    assert(of(frame({ main: listen + '    client->hash_set( `/Detail` ).\n' }), W).length === 0, 'a registered listener: silent');
    assert(of(frame({ main: listen.replace(`${CS}hash_attach_changed`, '`HASH_ATTACH_CHANGED`') + '    client->hash_set( `/Detail` ).\n' }), W).length === 0, 'the listener registered by its literal');
    assert(of(frame({ inherits: ' INHERITING FROM zcl_review_base', main: '    client->hash_set( `/Detail` ).\n' }), W).length === 0, 'a class that inherits: the base may register');
    assert(of(frame({ main: '    NEW zcl_review_router( client ).\n    client->hash_set( `/Detail` ).\n' }), W).length === 0, 'the client handed to another object');
    assert(of(frame({ main: '    DATA(lv_doc) = `call client->hash_set( ) to write the hash`.\n' }), W).length === 0, 'a call quoted in a literal is prose');
  });

  section('hash-mode-conflict: routing, the app-owned hash and the app state exclude each other', () => {
    const C = 'hash-mode-conflict';
    const both = frame({ main: `    client->follow_up_action( ${CS}hash_routing ).\n    client->app_state_set_active( ).\n` });
    const f = of(both, C);
    assert(f.length === 1 && f[0].value === 'hash_routing and app_state_set_active', `two claims (${f[0]?.value})`);
    assert(f[0]?.line === lineOf(both, 'client->app_state_set_active'), 'on the second');
    assert(of(frame({ main: listen + `    client->follow_up_action( ${CS}hash_routing ).\n` }), C).length === 1, 'a listener beside routing');
    assert(of(frame({ main: `    client->follow_up_action( ${CS}hash_routing ).\n` }), C).length === 0, 'one mode alone');
    assert(of(frame({ main: `    client->follow_up_action( ${CS}hash_routing ).\n    client->app_state_set_active( abap_false ).\n` }), C).length === 0, 'app_state_set_active( abap_false ) switches off and is no claim');
    assert(of(frame({ main: listen + '    client->hash_set( `/Detail` ).\n' }), C).length === 0, 'a listener and its writes are one mode');
  });

  section('server-action-wired-in-view: a name the server consumes is no action for the browser', () => {
    const S = 'server-action-wired-in-view';
    const wire = (call) => frame({ main: listen, attrs: `            )->a( n = \`press\` v = ${call}\n` });
    for (const name of ['hash_set', 'hash_replace', 'hash_attach_changed', 'hash_routing', 'app_state_set_active']) {
      const f = of(wire(`client->_event_client( ${CS}${name} )`), S);
      assert(f.length === 1 && f[0].value === name && f[0].severity === 'error', `_event_client( cs_event-${name} ) (${f.length})`);
    }
    assert(of(wire(`client->follow_up_action( ${CS}hash_set )`), S).length === 1, 'a follow_up_action( ) whose result is wired');
    const literal = of(wire('client->_event_client( `SET_NAV_ROUTING` )'), S);
    assert(literal.length === 1 && literal[0].value === 'hash_routing', `the constant's value as a literal (${literal[0]?.value})`);
    // what is not reported
    assert(of(wire(`client->_event_client( ${CS}hash_back )`), S).length === 0, 'hash_back is a frontend action');
    assert(of(frame({ main: listen + `    client->follow_up_action( ${CS}hash_set ).\n` }), S).length === 0, 'the statement in a handler');
    assert(of(frame({ main: listen }), S).length === 0, 'the listener registered as a statement');
  });
}
