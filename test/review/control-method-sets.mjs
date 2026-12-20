/*
 * CONTROL_BY_ID's closed sets as abap2UI5 main has them - the deny list
 * (`CONTROL_METHOD_DENY_EXACT`), the argument kinds of the declared methods
 * (`CONTROL_METHODS`) - and the keyboard-shortcut aliases, read through the
 * vendored manifest (data/abap2ui5-manifest.json, lib/abap2ui5-sets.mjs).
 *
 * The 2026-12-19 sync (abap2UI5 main 52cea06, z2ui5_cl_ui5f_bundle): the
 * deny list gained the control lifecycle hooks `init`, `onBeforeRendering`
 * and `onAfterRendering`, `toDetail` and `toMaster` take a transition name
 * after the page id (`["controlId","string"]`, as `to` already did), and
 * `plus` became an alias of `+` in a shortcut combo. The first two move a
 * verdict (denied-control-method, control-call-arg-count); the alias does
 * not - `plus` was a non-modifier key before as well, so a `Ctrl+Plus` combo
 * was never reported. See test/review/README.md for the harness.
 */

const VIEW = '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc`\n        )->a( n = `xmlns` v = `sap.m`\n        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
  + '        )->ele( `SplitContainer`\n            )->a( n = `id` v = `split`\n'
  + '            )->tag( `Input`\n                )->a( n = `id` v = `inp`\n                )->a( n = `value` v = client->_bind( name )\n        )->end( ).\n'
  + '    client->view_display( view->stringify( ) ).\n';
const app = (main) => 'CLASS zcl_ctrl_sets DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA name TYPE string.\nENDCLASS.\n\n'
  + 'CLASS zcl_ctrl_sets IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + VIEW + main
  + '    IF client->check_on_event( `SAVE` ).\n    ENDIF.\n  ENDMETHOD.\nENDCLASS.\n';
const byId = (...args) => `    client->follow_up_action( val = client->cs_event-control_by_id t_arg = VALUE #( ${args.map((a) => `( \`${a}\` )`).join(' ')} ) ).\n`;

export default async function ({ section, assert, checkAbapSource }) {
  const of = (src, type) => checkAbapSource(src, { render: false, properties: true, minUi5: '1.71' }).findings.filter((x) => x.type === type);

  section('control method sets: the lifecycle hooks are denied by exact name', () => {
    for (const hook of ['init', 'onBeforeRendering', 'onAfterRendering']) {
      const found = of(app(byId('inp', hook)), 'denied-control-method');
      assert(found.length === 1 && found[0].value === hook && found[0].member === hook,
        `denied-control-method: CONTROL_BY_ID ${hook}( ) is refused by the frontend (got ${found.map((x) => `${x.value}/${x.member}`).join() || 'none'})`);
    }
    assert(of(app(byId('inp', 'initialize')), 'denied-control-method').length === 0,
      'denied-control-method: the list is exact, a method that only starts with init is not denied');
    assert(of(app(byId('inp', 'focus')), 'denied-control-method').length === 0,
      'denied-control-method: an ordinary control method still passes');
  });

  section('control method sets: toDetail and toMaster take a transition after the page id', () => {
    for (const method of ['toDetail', 'toMaster']) {
      assert(of(app(byId('split', method, 'inp', 'flip')), 'control-call-arg-count').length === 0,
        `control-call-arg-count: ${method}( pageId, transition ) is two declared arguments`);
      const extra = of(app(byId('split', method, 'inp', 'flip', 'more')), 'control-call-arg-count');
      assert(extra.length === 1 && extra[0].member === method && extra[0].count === 2 && extra[0].value === '3',
        `control-call-arg-count: a third argument to ${method}( ) is still past the declared kinds (got ${extra.map((x) => `${x.member}:${x.count}/${x.value}`).join() || 'none'})`);
    }
  });

  section('control method sets: plus is an alias of + in a shortcut combo', () => {
    const combo = (keys) => app(`    client->follow_up_action( val = client->cs_event-keyboard_shortcut t_arg = VALUE #( ( \`${keys}\` ) ( \`SAVE\` ) ) ).\n`);
    assert(of(combo('Ctrl+Plus'), 'invalid-keyboard-shortcut').length === 0,
      'invalid-keyboard-shortcut: Ctrl+Plus names a key');
    assert(of(combo('Ctrl+Shift'), 'invalid-keyboard-shortcut').length === 1,
      'invalid-keyboard-shortcut: a modifiers-only combo is still reported');
  });
}
