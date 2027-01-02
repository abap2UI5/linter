/*
 * A setting whose switch on the same control is off (2027-01): the counterpart
 * of event-without-enabling-property for properties and aggregations.
 *
 * Every row was run in Chromium on OpenUI5 1.154, switch off and on: an Input
 * with suggestionItems opened its popup only under showSuggestion (a
 * MultiInput always), a list of 30 rows with growingThreshold 5 rendered 30
 * against 5, valueHelpOnly let the field be typed into, a Panel with
 * expanded="false" stayed open, 400 px wide no column popped in without both
 * demandPopin and minScreenWidth, and a grid table showed no row actions.
 *
 * Fixture: test/fixtures/switchedoff.view.xml. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';

const RULE = 'setting-without-enabling-property';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const xml = (src) => checkXmlSource(src, { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === RULE);
  const got = xml(fs.readFileSync(f('switchedoff.view.xml'), 'utf8'));
  const show = (fs_) => fs_.map((x) => `${x.line}:${x.control.replace(/^sap\.(m|ui\.table)\./, '')}.${x.member}:${x.value}`);

  section('setting-without-enabling-property: every row of the table, once', () => {
    const want = [
      '4:Input.suggestionItems:showSuggestion', '6:Input.suggestionItems:showSuggestion', '8:Input.suggestionRows:showSuggestion',
      '9:Input.valueHelpOnly:showValueHelp', '11:List.growingThreshold:growing', '13:List.growingScrollToLoad:growing',
      '14:Panel.expanded:expandable', '18:Column.demandPopin:minScreenWidth', '19:Column.popinDisplay:demandPopin',
      '24:Table.rowActionTemplate:rowActionCount',
    ];
    assert(show(got).join() === want.join(), `the ten, and only those (${show(got).join(' | ')})`);
    assert(got.every((x) => x.severity === 'hint'), 'a hint');
    const msg = (m) => got.find((x) => x.member === m)?.message ?? '';
    assert(/showSuggestion is not true — typing opens no suggestion list, and nothing is logged; set showSuggestion to true/.test(msg('suggestionItems')), `the message (${msg('suggestionItems')})`);
    assert(/rowActionCount is not set — .*; set rowActionCount, or/.test(msg('rowActionTemplate')), `a switch that is a number (${msg('rowActionTemplate')})`);
    assert(/minScreenWidth is not set — the column never moves/.test(msg('demandPopin')), `a column (${msg('demandPopin')})`);
  });

  section('setting-without-enabling-property: a switch the class writes in a way this tool cannot follow', () => {
    const app = (extra) => checkAbapSource('CLASS zcl_sw DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mt_rows TYPE string_table.\n    DATA mv_x TYPE string.\n'
      + 'ENDCLASS.\n\nCLASS zcl_sw IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    DATA(lv_x) = to_lower( mv_x ).\n'
      + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
      + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
      + `        )->ele( \`List\` )->a( n = \`items\` v = client->_bind( mt_rows ) )->a( n = \`growingThreshold\` v = \`20\` ${extra}\n`
      + '            )->tag( `StandardListItem` )->a( n = `title` v = `x` ).\n'
      + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n', { render: false }).findings.filter((x) => x.type === RULE);
    assert(show(app('')).join() === '13:List.growingThreshold:growing', `no growing (${show(app(''))})`);
    assert(app(')->a( n = `growing` v = lv_x').length === 0, 'growing from a local');
    assert(app(')->a( n = `growing` b = abap_true').length === 0, 'growing through the boolean parameter');
  });
}
