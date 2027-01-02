/*
 * The nested displays of z2ui5_if_client (lib/nested-view.mjs):
 * nest-view-target - the anchor is not there, or cannot take the view - and
 * nest-view-without-destroy, which used to claim that every call without
 * method_destroy "adds one more fragment". The frontend destroys the previous
 * nested view itself; what is left of the rule is the page container that
 * keeps showing its own page. See test/review/README.md for the harness.
 */
import { applyFixes } from '../../lib/fix.mjs';

const NEST_RULES = ['nest-view-target', 'nest-view-without-destroy'];

/* An app whose page holds `host`, and which nests with `args` on an event. */
const app = (host, args, { method = 'nest_view_display', show = 'client->view_display( view->stringify( ) ).' } = {}) => `CLASS zcl_review_nest DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.

CLASS zcl_review_nest IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_event( \`NEST\` ).
      DATA(nest) = z2ui5_cl_ui5_view_builder=>factory( ).
      nest->ele( n = \`View\` ns = \`mvc\`
          )->a( n = \`xmlns\`     v = \`sap.m\`
          )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
          )->tag( \`Text\`
              )->a( n = \`text\` v = \`nested\` ).
      client->${method}( val = nest->stringify( ) ${args} ).
      RETURN.
    ENDIF.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = \`View\` ns = \`mvc\`
        )->a( n = \`xmlns\`     v = \`sap.m\`
        )->a( n = \`xmlns:f\`   v = \`sap.f\`
        )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
        )->ele( \`Page\`
            )->tag( \`Button\`
                )->a( n = \`text\`  v = \`Show\`
                )->a( n = \`press\` v = client->_event( \`NEST\` )
            ${host} ).
    ${show}

  ENDMETHOD.

ENDCLASS.
`;
const tag = (control, ns = '') => `)->tag( n = \`${control}\`${ns ? ` ns = \`${ns}\`` : ''}\n                )->a( n = \`id\` v = \`host\``;
const holding = (control, child, ns = '') => `)->ele( n = \`${control}\`${ns ? ` ns = \`${ns}\`` : ''}\n                )->a( n = \`id\` v = \`host\`\n                ${child}\n`;
const PAGE = ')->tag( `Page`\n                    )->a( n = `title` v = `own`';
const call = (insert, destroy, id = 'host') => `id = \`${id}\` method_insert = \`${insert}\`${destroy ? ` method_destroy = \`${destroy}\`` : ''}`;

export default async function ({ section, assert, checkAbapSource }) {
  const judge = (src) => checkAbapSource(src, { render: false, properties: true, minUi5: '1.120' }).findings;
  const nest = (...a) => judge(app(...a)).filter((x) => NEST_RULES.includes(x.type));
  const fixed = (src) => applyFixes(src, judge(src)).output;

  section('nest-view-target: an id no view of the class declares', () => {
    const typo = app(tag('VBox'), call('addItem', 'removeAllItems', 'Host'));
    const [hit, ...more] = nest(tag('VBox'), call('addItem', 'removeAllItems', 'Host'));
    assert(hit?.type === 'nest-view-target' && hit.value === 'Host' && hit.suggestion === 'host' && !more.length, 'reported once, with the id meant');
    assert(hit.line === typo.slice(0, typo.indexOf('nest_view_display')).split('\n').length, 'at the call');
    assert(fixed(typo).includes('id = `host` method_insert'), 'the id is rewritten up to letter case');
    assert(nest(tag('VBox'), call('addItem', 'removeAllItems', 'other'))[0]?.fixes === undefined, 'an unrelated id has no fix');
    assert(nest(tag('VBox'), call('addItem', 'removeAllItems', 'other'), { method: 'nest2_view_display' })[0]?.member === 'nest2_view_display', 'the second slot is judged by the same contract');
    // a sub-app nests into the view of its host: the id is another class's
    assert(!nest(tag('VBox'), call('addItem', 'removeAllItems', 'other'), { show: 'client->popup_display( view->stringify( ) ).' }).length, 'silent in a class that displays no main view');
    assert(!nest(`${tag('VBox')}\n            )->tag( \`VBox\` )->a( n = \`id\` v = lv_id`, call('addItem', 'removeAllItems', 'other')).length, 'silent where an id is built at runtime');
    assert(!nest(tag('VBox'), 'id = lv_id method_insert = `addItem` method_destroy = `removeAllItems`').length, 'silent for a runtime id');
  });

  section('nest-view-target: a mutator the anchor does not have', () => {
    for (const [control, insert, destroy, goodInsert, goodDestroy, ns] of [
      ['VBox', 'addContent', 'removeAllContent', 'addItem', 'removeAllItems'],
      ['HBox', 'addItems', 'removeAllItem', 'addItem', 'removeAllItems'],
      ['VBox', 'additem', 'destroyitems', 'addItem', 'destroyItems'],
      ['Page', 'addItem', 'removeAllItems', 'addContent', 'removeAllContent'],
      ['Panel', 'setContent', 'removeAllContents', 'addContent', 'removeAllContent'],
      ['DynamicPage', 'addContent', 'removeAllContent', 'setContent', 'destroyContent', 'f'],
      ['FlexibleColumnLayout', 'addMidColumnPages', 'removeAllMidColumnPage', 'addMidColumnPage', 'removeAllMidColumnPages', 'f'],
    ]) {
      const args = call(insert, destroy);
      const found = nest(tag(control, ns), args);
      assert(found.map((x) => `${x.type}:${x.member}:${x.suggestion}`).join() === `nest-view-target:${insert}:${goodInsert},nest-view-target:${destroy}:${goodDestroy}`,
        `${control}: ${insert}/${destroy} (${found.map((x) => `${x.member}->${x.suggestion}`).join(', ') || 'none'})`);
      const out = fixed(app(tag(control, ns), args));
      assert(out.includes(call(goodInsert, goodDestroy)), `${control}: fixed to ${goodInsert}/${goodDestroy}`);
      assert(!judge(out).some((x) => NEST_RULES.includes(x.type)), `${control}: the fixed call is silent`);
    }
  });

  section('nest-view-target: an insert that takes no view', () => {
    const [hit, ...more] = nest(tag('List'), call('addItem', 'removeAllItems'));
    assert(hit?.type === 'nest-view-target' && hit.expected === 'sap.m.ListItemBase' && !hit.fixes && !more.length, 'a List takes list items only');
    assert(!nest(tag('IconTabBar'), call('addItem', 'removeAllItems')).length, 'an interface type is not judged');
  });

  section('nest-view-target: what exists, and what it cannot know, is silent', () => {
    for (const [control, insert, destroy, ns] of [
      ['VBox', 'addItem', 'removeAllItems'], ['Page', 'addContent', 'destroyContent'], ['ScrollContainer', 'addContent', 'removeAllContent'],
      ['NavContainer', 'addPage', 'removeAllPages'], ['SplitApp', 'addDetailPage', 'removeAllDetailPages'], ['SplitApp', 'addPage', 'removeAllDetailPages'],
      ['FlexibleColumnLayout', 'addEndColumnPage', 'removeAllEndColumnPages', 'f'], ['DynamicPage', 'setContent', 'destroyContent', 'f'],
      ['VBox', 'placeNested', 'clearNested'],
    ]) assert(!nest(tag(control, ns), call(insert, destroy)).length, `silent: ${control} ${insert}/${destroy}`);
    assert(!nest(tag('Mystery', 'my'), call('addContent', 'removeAllContent')).length, 'a control the snapshot does not know');
    const helper = (call) => nest(tag('VBox'), 'id = `other` method_insert = `addItem` method_destroy = `removeAllItems`', { show: `${call}\n    client->view_display( view->stringify( ) ).` });
    assert(!helper('zcl_layout=>build( view ).').length && !helper('NEW zcl_layout( io_view = view )->build( ).').length, 'a view another class builds on may hold the anchor');
    assert(helper('zcl_layout=>log( `view` ).').length === 1, 'a call that gets no view does not');
    assert(!nest(tag('VBox'), 'id = `host` method_insert = lv_insert method_destroy = lv_destroy').length, 'runtime methods');
  });

  section('nest-view-without-destroy: only behind a page that stays', () => {
    for (const [host, insert, clear] of [
      [holding('NavContainer', PAGE), 'addPage', 'removeAllPages'],
      [holding('App', PAGE), 'addPage', 'removeAllPages'],
      [holding('Carousel', PAGE), 'addPage', 'removeAllPages'],
      [holding('SplitApp', `)->ele( \`detailPages\`\n                ${PAGE}`), 'addDetailPage', 'removeAllDetailPages'],
      [holding('FlexibleColumnLayout', `)->ele( n = \`midColumnPages\` ns = \`f\`\n                ${PAGE}`, 'f'), 'addMidColumnPage', 'removeAllMidColumnPages'],
    ]) {
      const found = nest(host, call(insert));
      assert(found.length === 1 && found[0].type === 'nest-view-without-destroy' && found[0].allowed === clear && !found[0].fixes, `reported, naming ${clear} (${found.map((x) => x.type).join() || 'none'})`);
      assert(!nest(host, call(insert, clear)).length, `silent with ${clear}`);
    }
    // the previous nested view is destroyed by the frontend, so none of these stacks
    for (const [host, insert] of [
      [tag('NavContainer'), 'addPage'], [tag('VBox'), 'addItem'], [holding('VBox', PAGE), 'addItem'], [holding('Page', PAGE), 'addContent'],
      [holding('FlexibleColumnLayout', `)->ele( n = \`beginColumnPages\` ns = \`f\`\n                ${PAGE}`, 'f'), 'addMidColumnPage'],
    ]) assert(!nest(host, call(insert)).length, `silent: ${insert} where no page is in the way`);
  });
}
