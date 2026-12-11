/*
 * selected-key-without-item-key - selectedKey is bound and the items carry no
 * key, from abap2UI5's backlog item linter-selected-key-without-item-key
 * (2026-12-11). See test/review/README.md for the harness.
 *
 * Every item without a key has the same empty key, so the bound attribute
 * cannot tell them apart: whatever the user picks, the backend reads an
 * initial value.
 */
const RULE = 'selected-key-without-item-key';
const app = (chain) => 'CLASS zcl_sk DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    TYPES: BEGIN OF ty_s, key TYPE string, name TYPE string, END OF ty_s.\n'
  + '    DATA mt_rows TYPE STANDARD TABLE OF ty_s WITH EMPTY KEY.\n    DATA mv_key TYPE string.\n    DATA mt_keys TYPE string_table.\n'
  + 'ENDCLASS.\n\nCLASS zcl_sk IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(lv_k) = to_upper( mv_key ).\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->a( n = `xmlns:core` v = `sap.ui.core` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
const SK = 'client->_bind( mv_key )';
const ITEMS = 'client->_bind( mt_rows )';

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const of = (chain) => checkAbapSource(app(chain), opts).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.control}.${x.member}`).join() || 'none';

  section('selected-key-without-item-key: a bound selectedKey over items without a key', () => {
    const sel = of(`        )->ele( \`Select\` )->a( n = \`selectedKey\` v = ${SK} )->a( n = \`items\` v = ${ITEMS}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`{NAME}\``);
    assert(sel.length === 1 && sel[0].control === 'sap.m.Select' && sel[0].member === 'selectedKey', `a Select with a bound item template (${show(sel)})`);
    assert(/key/.test(sel[0]?.message ?? ''), 'the message names the key');
    const lit = of(`        )->ele( \`ComboBox\` )->a( n = \`selectedKey\` v = ${SK}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`A\` )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`B\``);
    assert(lit.length === 1 && lit[0].control === 'sap.m.ComboBox', `a ComboBox with literal items (${show(lit)})`);
    const multi = of(`        )->ele( \`MultiComboBox\` )->a( n = \`selectedKeys\` v = client->_bind( mt_keys ) )->a( n = \`items\` v = ${ITEMS}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`{NAME}\``);
    assert(multi.length === 1 && multi[0].member === 'selectedKeys', `selectedKeys of a MultiComboBox (${show(multi)})`);
    const seg = of(`        )->ele( \`SegmentedButton\` )->a( n = \`selectedKey\` v = ${SK}\n            )->ele( \`items\` )->tag( \`SegmentedButtonItem\` )->a( n = \`text\` v = \`A\` )->tag( \`SegmentedButtonItem\` )->a( n = \`text\` v = \`B\``);
    assert(seg.length === 1 && seg[0].control === 'sap.m.SegmentedButton', `a SegmentedButton (${show(seg)})`);
    const tabs = of(`        )->ele( \`IconTabBar\` )->a( n = \`selectedKey\` v = ${SK}\n            )->ele( \`items\` )->tag( \`IconTabFilter\` )->a( n = \`text\` v = \`A\` )->tag( \`IconTabSeparator\` )->tag( \`IconTabFilter\` )->a( n = \`text\` v = \`B\``);
    assert(tabs.length === 1 && tabs[0].control === 'sap.m.IconTabBar', `an IconTabBar, a separator among the filters (${show(tabs)})`);
  });

  section('selected-key-without-item-key: what is not reported', () => {
    const none = (chain, why) => { const got = of(chain); assert(got.length === 0, `${why} (${show(got)})`); };
    none(`        )->ele( \`Select\` )->a( n = \`selectedKey\` v = ${SK} )->a( n = \`items\` v = ${ITEMS}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`key\` v = \`{KEY}\` )->a( n = \`text\` v = \`{NAME}\``, 'items with a key');
    none(`        )->ele( \`Select\` )->a( n = \`selectedKey\` v = ${SK}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`key\` v = lv_k )->a( n = \`text\` v = \`A\``, 'an item key the reconstructor could not resolve');
    none(`        )->ele( \`Select\` )->a( n = \`selectedKey\` v = \`A\`\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`A\``, 'a literal selectedKey');
    none(`        )->ele( \`Select\` )->a( n = \`selectedKey\` v = ${SK} )->a( n = \`items\` v = ${ITEMS}`, 'items this document does not hold');
    none(`        )->ele( \`Select\` )->a( n = \`selectedItem\` v = ${SK}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`A\``, 'selectedItem instead');
    none(`        )->ele( \`IconTabBar\` )->a( n = \`selectedKey\` v = ${SK}\n            )->ele( \`items\` )->tag( \`IconTabFilter\` )->a( n = \`key\` v = \`A\` )->tag( \`IconTabSeparator\` )->tag( \`IconTabFilter\` )->a( n = \`key\` v = \`B\``, 'an IconTabBar whose filters have a key, beside a separator');
    none(`        )->ele( \`Select\` )->a( n = \`selectedKey\` v = ${SK}\n            )->tag( n = \`Item\` ns = \`core\` )->a( n = \`key\` v = \`A\` )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`B\``, 'some items with a key (not in a first cut)');
  });
}
