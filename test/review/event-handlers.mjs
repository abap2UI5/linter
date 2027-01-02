/*
 * Which events a class raises and which it handles: handler-without-event
 * (a WHEN nothing raises), frontend-action-as-backend-event (a client
 * constant wired as a backend event) and smart-variant-without-init (the
 * variant handshake is an event too). From the 2026-09-27 round - defects
 * linter 0.8.0 showed over the abap2UI5 corpora, each with the shape that
 * reproduced it: handler-without-event reading every WHEN as a handler,
 * smart-variant-without-init not knowing `filter_bar_variant_init`,
 * frontend-action-as-backend-event reading the class's own `cs_event`
 * constant as the client's. See test/review/README.md for the harness.
 */

/* A complete app class around one main( ): `defs` lands in the PUBLIC
 * SECTION, `main` before the view is built, `attrs` on the view's Button,
 * `chain` after the Button, `xmlns` beside the two namespace declarations,
 * `prot` in the PROTECTED SECTION, `methods` after main( ). */
const frame = ({ defs = '', main = '', attrs = '', chain = '', xmlns = '', prot = '', methods = '' } = {}) =>
  'CLASS zcl_review_round0927 DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_text TYPE string.\n'
  + defs
  + '  PROTECTED SECTION.\n' + prot + '  PRIVATE SECTION.\nENDCLASS.\n\n'
  + 'CLASS zcl_review_round0927 IMPLEMENTATION.\n\n  METHOD z2ui5_if_app~main.\n\n'
  + main
  + '\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc`\n'
  + '        )->a( n = `xmlns`     v = `sap.m`\n'
  + '        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
  + xmlns
  + '        )->ele( `Page`\n'
  + '          )->a( n = `id` v = `mainPage`\n'
  + '          )->tag( `Button`\n'
  + '            )->a( n = `text` v = client->_bind( mv_text )\n'
  + attrs
  + chain
  + '        )->end( ).\n\n'
  + '    client->view_display( view->stringify( ) ).\n\n  ENDMETHOD.\n\n'
  + methods
  + 'ENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false, properties: true, minUi5: '1.120' };
  const judge = (src) => checkAbapSource(src, opts).findings;
  const of = (src, type) => judge(src).filter((x) => x.type === type);
  const lineOf = (src, needle) => src.slice(0, src.indexOf(needle)).split('\n').length;

  section('event handlers: the frame is clean', () => {
    const noise = judge(frame()).map((x) => x.type);
    assert(noise.length === 0, `the frame reports nothing on its own (${noise.join(', ') || 'none'})`);
  });

  // ------------------------------------------------ handler-without-event

  section('event-without-handler: a dispatcher over constants, a pattern and a <> guard', () => {
    const count = (main) => of(frame({
      defs: '    CONSTANTS c_go TYPE string VALUE `GO`.\n    CONSTANTS: BEGIN OF cs_ev, go TYPE string VALUE `GO`, END OF cs_ev.\n',
      attrs: '            )->a( n = `press` v = client->_event( `GO` )\n',
      main,
    }), 'event-without-handler').length;
    const when = (head, name) => `    CASE ${head}.\n      WHEN ${name}.\n        mv_text = \`x\`.\n    ENDCASE.\n`;
    assert(count(when('client->get_event( )', 'c_go')) === 0, 'WHEN c_go may handle it');
    assert(count(when('client->get_event( )', '`OTHER` OR cs_ev-go')) === 0, 'and so may a component among alternatives');
    assert(count('    IF client->get_event( ) = cs_ev-go.\n      mv_text = `x`.\n    ENDIF.\n') === 0, 'and a comparison with a constant');
    assert(count('    IF client->get_event( ) CP `G*`.\n      mv_text = `x`.\n    ENDIF.\n') === 0, 'and a pattern');
    assert(count('    IF client->get_event( ) <> `GO`.\n      RETURN.\n    ENDIF.\n    mv_text = `x`.\n') === 0, 'what follows a <> guard is the handler');
    // the counter-cases: the same words where they say nothing about GO
    assert(count('    IF client->get_event( ) <> `STOP`.\n      RETURN.\n    ENDIF.\n    mv_text = `x`.\n') === 1, 'a guard for another event is no handler for this one');
    assert(count(when('mv_text', 'c_go')) === 1, 'a CASE over something else is no dispatcher');
    assert(count('    CASE client->get_event( ).\n      WHEN `STOP`.\n        mv_text = SWITCH #( mv_text WHEN c_go THEN `1` ).\n        CASE mv_text.\n          WHEN c_go.\n            mv_text = `x`.\n        ENDCASE.\n    ENDCASE.\n') === 1, 'nor are a SWITCH arm and a CASE nested in a handler');
  });

  section('a client call that declares its event raises it: timer_set( ) - and the event of a removed call is nobody\'s finding', () => {
    /* window_bind_tab( val total event ) raised its event whenever the table
     * needed rows; abap2UI5 1.153.0 removed the method. The call is
     * removed-api's: its event is no raise that wants a handler, and its
     * handler no dead branch - the class was written for a release that
     * raised it. Read off the deprecations, not off the method's name. */
    const press = '            )->a( n = `press` v = client->_event( `SAVE` )\n';
    const defs = '    DATA mt_rows TYPE STANDARD TABLE OF string WITH EMPTY KEY.\n    DATA mv_total TYPE i.\n';
    const bind = (event) => '    DATA(lv_rows) = client->window_bind_tab( val = mt_rows total = mv_total event = ' + event + ' ).\n';
    const handlers = '    IF client->check_on_event( `SAVE` ).\n    ENDIF.\n    IF client->check_on_event( `ROWS` ).\n    ENDIF.\n';
    const windowed = frame({ defs, attrs: press, main: handlers + bind('`ROWS`') });
    assert(of(windowed, 'removed-api').map((x) => `${x.value} ${x.line}`).join() === `window_bind_tab ${lineOf(windowed, 'client->window_bind_tab')}`, 'the call is reported as removed');
    assert(of(windowed, 'handler-without-event').length === 0, 'the handler of the event a removed call declared is no dead branch');
    assert(of(windowed, 'event-without-handler').length === 0, 'and nothing is unhandled');
    const typo = frame({ defs, attrs: press, main: handlers.replace('`ROWS`', '`ROWS_`') + bind('`ROWS`') });
    assert(of(typo, 'handler-without-event').map((x) => x.value).join() === 'ROWS_', 'a handler for ROWS_ against event = `ROWS` is still a dead branch');
    assert(of(typo, 'event-without-handler').length === 0, 'the event of a call that does not compile asks for no handler: removed-api is the one finding at that call');
    const dynamic = frame({ defs, attrs: press, main: handlers.replace('`ROWS`', '`GHOST`') + bind('lv_event') });
    assert(of(dynamic, 'handler-without-event').length === 0, 'an event named by a variable: the raised set is unknowable');
    const migrated = frame({ defs, attrs: press, main: handlers + '    DATA(lv_rows) = client->_bind( mt_rows ).\n' });
    assert(of(migrated, 'handler-without-event').map((x) => x.value).join() === 'ROWS', 'once the call is gone, the handler it left behind is a dead branch');
    const other = frame({ attrs: press, main: handlers + '    lo_grid->window_bind_tab( val = mt_rows event = `ROWS` ).\n' });
    assert(of(other, 'handler-without-event').map((x) => x.value).join() === 'ROWS', 'a method of that name on another object declares nothing');
    const timer = frame({ attrs: press, main: handlers.replace('`ROWS`', '`TICK`') + '    client->timer_set( interval_ms = 1000 event = `TICK` ).\n' });
    assert(of(timer, 'handler-without-event').length === 0, 'timer_set( event = ) raises too');
    const dead = frame({ attrs: press, main: '    IF client->check_on_event( `SAVE` ).\n    ENDIF.\n    client->timer_set( interval_ms = 1000 event = `TICK` ).\n' });
    assert(of(dead, 'event-without-handler').map((x) => x.value).join() === 'TICK', 'a timer event nothing handles');
  });

  section('handler-without-event: only the WHENs of a CASE over the event are handlers', () => {
    const src = frame({
      attrs: '            )->a( n = `press` v = client->_event( `SAVE` )\n',
      main: '    CASE client->get_event( ).\n'
        + '      WHEN `SAVE`.\n'
        + '        CASE mv_text.\n          WHEN `NESTED`.\n        ENDCASE.\n'
        + '      WHEN `GHOST`.\n'
        + '    ENDCASE.\n'
        + '    DATA(lv_operator) = to_upper( mv_text ).\n'
        + '    CASE lv_operator.\n      WHEN `EQ`.\n      WHEN `CONTAINS`.\n    ENDCASE.\n'
        + '    CASE mv_text.\n      WHEN `n`.\n    ENDCASE.\n',
    });
    const found = of(src, 'handler-without-event');
    assert(found.map((x) => x.value).join() === 'GHOST', `only GHOST, in the event CASE (${found.map((x) => x.value).join(', ')})`);
    assert(found[0]?.line === lineOf(src, 'WHEN `GHOST`'), 'on its WHEN');

    // the event read into a variable, and handed to a method as a parameter
    const indirect = frame({
      attrs: '            )->a( n = `press` v = client->_event( `SAVE` )\n',
      prot: '    METHODS on_event IMPORTING event TYPE string.\n',
      main: '    DATA(lv_event) = client->get( )-event.\n'
        + '    CASE lv_event.\n      WHEN `SAVE`.\n      WHEN `DEAD_VAR`.\n    ENDCASE.\n'
        + '    on_event( client->get_event( ) ).\n',
      methods: '  METHOD on_event.\n    CASE event.\n      WHEN `DEAD_PARAM`.\n    ENDCASE.\n  ENDMETHOD.\n\n',
    });
    const hits = of(indirect, 'handler-without-event').map((x) => x.value).sort();
    assert(hits.join() === 'DEAD_PARAM,DEAD_VAR', `a variable assigned from the event and a parameter handed it are the event (${hits.join(', ')})`);
  });

  section('handler-without-event: a SWITCH\'s WHEN is no handler, and a CASE inside a literal opens no block', () => {
    const src = frame({
      attrs: '            )->a( n = `press` v = client->_event( `SAVE` )\n',
      prot: '    METHODS refresh.\n',
      main: '    CASE client->get_event( ).\n'
        + '      WHEN `SAVE`.\n'
        + '        mv_text = SWITCH #( mv_text WHEN `Phone` THEN `M` WHEN `Tablet` THEN `L` ELSE `XL` ).\n'
        + '        client->message_toast_display( `a text about a USE CASE` ).\n'
        + '        client->message_box_display( text = `CASE one, CASE two` ).\n'
        + '    ENDCASE.\n',
      methods: '  METHOD refresh.\n    CASE mv_text.\n      WHEN `inStock`.\n    ENDCASE.\n  ENDMETHOD.\n\n',
    });
    const found = of(src, 'handler-without-event').map((x) => x.value);
    assert(found.length === 0, `neither the SWITCH arms nor the CASE of another method are handlers (${found.join(', ')})`);
  });

  section('handler-without-event: the event a hash_attach_changed listener raises is raised', () => {
    const src = (wire) => frame({
      attrs: '            )->a( n = `press` v = client->_event( `SAVE` )\n',
      main: `    ${wire}\n`
        + '    CASE client->get_event( ).\n      WHEN `SAVE`.\n      WHEN `HASH_CHANGED`.\n    ENDCASE.\n',
    });
    for (const wire of [
      'client->follow_up_action( val = z2ui5_if_client=>cs_event-hash_attach_changed t_arg = VALUE #( ( `HASH_CHANGED` ) ) ).',
      'client->follow_up_action( val = `HASH_ATTACH_CHANGED` t_arg = VALUE #( ( `HASH_CHANGED` ) ) ).',
    ]) {
      const found = of(src(wire), 'handler-without-event').map((x) => x.value);
      assert(found.length === 0, `HASH_CHANGED is raised by the listener: ${wire} (${found.join(', ')})`);
    }
    // and like a timer's event, one no branch handles is a dead wire
    const dead = frame({ main: '    client->follow_up_action( val = client->cs_event-hash_attach_changed t_arg = VALUE #( ( `HASH_GONE` ) ) ).\n' });
    assert(of(dead, 'event-without-handler').map((x) => x.value).join() === 'HASH_GONE', 'an unhandled listener event is event-without-handler\'s, as a timer\'s is');
  });

  section('handler-without-event: an onclose name is raised - the message methods\' parameter and the onClose option', () => {
    const src = frame({
      attrs: '            )->a( n = `press` v = client->_event( `SAVE` )\n',
      main: '    CASE client->get_event( ).\n'
        + '      WHEN `SAVE`.\n'
        + '        client->message_box_display( text = `Delete?` onclose = `BOX_CLOSED` ).\n'
        + '        client->message_toast_display( text = `Saved` onclose = \'TOAST_DONE\' ).\n'
        + '        client->follow_up_action( val = client->cs_event-control_global t_arg = VALUE #( ( `MESSAGE_BOX` ) ( `warning` ) ( `Sure?` )\n'
        + '          ( `{"actions":["OK","CANCEL"],"onClose":"ANSWERED"}` ) ) ).\n'
        + '      WHEN `BOX_CLOSED`.\n'
        + '      WHEN `TOAST_DONE`.\n'
        + '      WHEN `ANSWERED`.\n'
        + '      WHEN `NEVER`.\n'
        + '    ENDCASE.\n',
    });
    const found = of(src, 'handler-without-event').map((x) => x.value);
    assert(found.join() === 'NEVER', `the three close events are raised, NEVER is not (${found.join(', ')})`);
  });

  // ------------------------------------------------ smart-variant-without-init

  section('smart-variant-without-init: filter_bar_variant_init is the handshake too', () => {
    const smart = (main = '') => frame({
      main,
      xmlns: '        )->a( n = `xmlns:smartvariants` v = `sap.ui.comp.smartvariants`\n',
      chain: '          )->tag( n = `SmartVariantManagement` ns = `smartvariants` )->a( n = `id` v = `variantMgmt`\n',
    });
    assert(of(smart(), 'smart-variant-without-init').length === 1, 'without any wire it is reported');
    for (const wire of [
      'client->follow_up_action( val = client->cs_event-filter_bar_variant_init t_arg = VALUE #( ( `variantMgmt` ) ( `filterBar` ) ) )',
      'client->follow_up_action( val = z2ui5_if_client=>cs_event-filter_bar_variant_init t_arg = VALUE #( ( `variantMgmt` ) ( `filterBar` ) ) )',
      'client->follow_up_action( val = `FILTER_BAR_VARIANT_INIT` t_arg = VALUE #( ( `variantMgmt` ) ( `filterBar` ) ) )',
    ]) {
      assert(of(smart(`    ${wire}.\n`), 'smart-variant-without-init').length === 0, `silent: ${wire}`);
    }
  });

  // ------------------------------------------------ frontend-action-as-backend-event

  section('frontend-action-as-backend-event: the class\'s own cs_event constant is not the client\'s', () => {
    const own = '    CONSTANTS:\n      BEGIN OF cs_event,\n        search TYPE string VALUE `SEARCH`,\n      END OF cs_event.\n';
    const wire = (defs, call) => frame({ defs, attrs: `            )->a( n = \`press\` v = ${call}\n`, main: '    IF client->check_on_event( cs_event-search ).\n    ENDIF.\n' });
    for (const call of ['client->_event( cs_event-search )', 'client->_event( val = cs_event-search )', 'client->_event( me->cs_event-search )', 'client->_event( zcl_review_round0927=>cs_event-search )']) {
      const hits = of(wire(own, call), 'frontend-action-as-backend-event');
      assert(hits.length === 0, `silent on the own constant: ${call} (${hits.map((x) => x.member).join(', ')})`);
    }
    for (const call of ['client->_event( client->cs_event-popup_close )', 'client->_event( z2ui5_if_client=>cs_event-popup_close )']) {
      assert(of(wire(own, call), 'frontend-action-as-backend-event').length === 1, `the client's constant is still reported beside an own one: ${call}`);
    }
    assert(of(wire('', 'client->_event( cs_event-popup_close )'), 'frontend-action-as-backend-event').length === 1,
      'without an own declaration the bare spelling is the interface\'s, as before');
  });
}
