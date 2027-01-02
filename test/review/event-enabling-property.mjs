/*
 * event-without-enabling-property - an event wired on a control whose
 * property that switches the event on is left at its default, from
 * abap2UI5's backlog item linter-event-without-enabling-property
 * (2026-12-11). See test/review/README.md for the harness.
 *
 * navButtonPress needs showNavButton, valueHelpRequest showValueHelp,
 * suggest showSuggestion, itemPress and an item's press an active item
 * type, selectionChange a mode, delete mode Delete. Each default is off.
 */
const RULE = 'event-without-enabling-property';
const app = (chain) => 'CLASS zcl_ev DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    DATA mt_rows TYPE string_table.\n    DATA mv_on TYPE abap_bool.\n    DATA mv_mode TYPE string.\n'
  + 'ENDCLASS.\n\nCLASS zcl_ev IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(lv_x) = to_upper( mv_mode ).\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
const EV = (n) => `client->_event( \`${n}\` )`;
const list = (attrs, item = '') => `        )->ele( \`List\` ${attrs}\n            )->tag( \`StandardListItem\` )->a( n = \`title\` v = \`x\` ${item}`;

export default async function ({ section, assert, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const of = (chain) => checkAbapSource(app(chain), opts).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.control}.${x.member}:${x.value}`).join() || 'none';

  section('event-without-enabling-property: the seven rows of the table', () => {
    const nav = of(`        )->a( n = \`navButtonPress\` v = ${EV('BACK')}`);
    assert(nav.length === 1 && nav[0].control === 'sap.m.Page' && nav[0].member === 'navButtonPress' && nav[0].value === 'showNavButton', `navButtonPress without showNavButton (${show(nav)})`);
    assert(/never/.test(nav[0]?.message ?? ''), 'the message says it never fires');
    const navFalse = of(`        )->a( n = \`showNavButton\` v = \`false\` )->a( n = \`navButtonPress\` v = ${EV('BACK')}`);
    assert(navFalse.length === 1, `showNavButton a literal false (${show(navFalse)})`);
    const input = of(`        )->tag( \`Input\` )->a( n = \`valueHelpRequest\` v = ${EV('VH')} )->a( n = \`suggest\` v = ${EV('S')} )->a( n = \`suggestionItemSelected\` v = ${EV('SI')}`);
    assert(input.length === 3 && show(input).includes('valueHelpRequest:showValueHelp') && show(input).includes('suggest:showSuggestion') && show(input).includes('suggestionItemSelected:showSuggestion'), `Input valueHelpRequest, suggest, suggestionItemSelected (${show(input)})`);
    const item = of(list(`)->a( n = \`itemPress\` v = ${EV('OPEN')} )->a( n = \`selectionChange\` v = ${EV('SEL')} )->a( n = \`delete\` v = ${EV('DEL')}`));
    assert(item.length === 3 && show(item).includes('itemPress:type') && show(item).includes('selectionChange:mode') && show(item).includes('delete:mode'), `itemPress, selectionChange, delete on a List (${show(item)})`);
    const del = of(list(`)->a( n = \`mode\` v = \`MultiSelect\` )->a( n = \`delete\` v = ${EV('DEL')}`));
    assert(del.length === 1 && del[0].member === 'delete', `delete under a mode that is not Delete (${show(del)})`);
    const press = of(list('', `)->a( n = \`press\` v = ${EV('P')}`));
    assert(press.length === 1 && press[0].control === 'sap.m.StandardListItem' && press[0].member === 'press', `press of an item without type (${show(press)})`);
    const inactive = of(list(`)->a( n = \`itemPress\` v = ${EV('OPEN')}`, ')->a( n = `type` v = `Inactive`'));
    assert(inactive.length === 1, `itemPress over items written Inactive (${show(inactive)})`);
    // a table whose items aggregation is written out, the template without a type
    const table = of(`        )->ele( \`Table\` )->a( n = \`items\` v = client->_bind( mt_rows ) )->a( n = \`itemPress\` v = ${EV('OPEN')}\n            )->ele( \`items\` )->tag( \`ColumnListItem\``);
    assert(table.length === 1 && table[0].control === 'sap.m.Table', `a Table with a ColumnListItem template (${show(table)})`);
  });

  section('event-without-enabling-property: what is not reported', () => {
    const none = (chain, why) => { const got = of(chain); assert(got.length === 0, `${why} (${show(got)})`); };
    none(`        )->a( n = \`showNavButton\` v = \`true\` )->a( n = \`navButtonPress\` v = ${EV('BACK')}`, 'showNavButton true');
    none(`        )->a( n = \`showNavButton\` v = client->_bind( mv_on ) )->a( n = \`navButtonPress\` v = ${EV('BACK')}`, 'showNavButton bound');
    none(`        )->a( n = \`showNavButton\` v = lv_x )->a( n = \`navButtonPress\` v = ${EV('BACK')}`, 'showNavButton unresolved');
    none(`        )->tag( \`Input\` )->a( n = \`showValueHelp\` v = \`true\` )->a( n = \`valueHelpRequest\` v = ${EV('VH')} )->a( n = \`showSuggestion\` v = \`true\` )->a( n = \`suggest\` v = ${EV('S')}`, 'Input with both switches on');
    none(`        )->tag( \`MultiInput\` )->a( n = \`valueHelpRequest\` v = ${EV('VH')}`, 'MultiInput sets showValueHelp in init( )');
    none(`        )->ele( \`NotificationList\` )->tag( \`NotificationListItem\` )->a( n = \`title\` v = \`x\` )->a( n = \`press\` v = ${EV('P')}`, 'NotificationListItem sets its type in init( )');
    none(list(`)->a( n = \`itemPress\` v = ${EV('OPEN')}`, ')->a( n = `type` v = `Navigation`'), 'itemPress over a Navigation item');
    none(list(`)->a( n = \`itemPress\` v = ${EV('OPEN')}`, ')->a( n = `type` v = client->_bind( mv_mode )'), 'itemPress over an item with a bound type');
    none(list(`)->a( n = \`itemPress\` v = ${EV('OPEN')}`, ')->a( n = `type` v = lv_x'), 'itemPress over an item with an unresolved type');
    none(`        )->tag( \`List\` )->a( n = \`items\` v = client->_bind( mt_rows ) )->a( n = \`itemPress\` v = ${EV('OPEN')}`, 'itemPress on a list whose items this document does not hold');
    none(list('', `)->a( n = \`type\` v = \`Active\` )->a( n = \`press\` v = ${EV('P')}`), 'press of an Active item');
    none(list(`)->a( n = \`mode\` v = \`SingleSelectMaster\` )->a( n = \`selectionChange\` v = ${EV('SEL')}`), 'selectionChange with a mode');
    none(list(`)->a( n = \`mode\` v = client->_bind( mv_mode ) )->a( n = \`selectionChange\` v = ${EV('SEL')} )->a( n = \`delete\` v = ${EV('DEL')}`), 'a bound mode');
    none(list(`)->a( n = \`mode\` v = \`Delete\` )->a( n = \`delete\` v = ${EV('DEL')}`), 'delete with mode Delete');
    none(`        )->tag( \`Select\` )->a( n = \`change\` v = ${EV('C')} )->tag( \`ComboBox\` )->a( n = \`selectionChange\` v = ${EV('SC')}`, 'selectionChange of a control that is no ListBase');
  });

  const view = (body) => checkXmlSource('<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc" xmlns:u="sap.ui.unified" xmlns:x="sap.uxap">\n' + body + '\n</mvc:View>\n', { render: false, file: 'x.view.xml' })
    .findings.filter((x) => x.type === RULE).map((x) => `${x.member}:${x.value}`).join();

  section('event-without-enabling-property: the same switch on the other controls', () => {
    // [ control, event, switch, the value that turns it on ]
    for (const [control, event, prop, on = 'true'] of [
      ['ObjectStatus', 'press', 'active'], ['ObjectNumber', 'press', 'active'], ['Toolbar', 'press', 'active'], ['OverflowToolbar', 'press', 'active'],
      ['ObjectIdentifier', 'titlePress', 'titleActive'], ['ObjectHeader', 'titlePress', 'titleActive'], ['ObjectHeader', 'introPress', 'introActive'], ['ObjectHeader', 'iconPress', 'iconActive'],
      ['SearchField', 'suggest', 'enableSuggestions'], ['MessageStrip', 'close', 'showCloseButton'], ['Panel', 'expand', 'expandable'], ['TabContainer', 'addNewButtonPress', 'showAddNewButton'],
      ['StandardListItem', 'detailPress', 'type', 'DetailAndActive'],
      ['PlanningCalendarRow', 'appointmentDrop', 'enableAppointmentsDragAndDrop'], ['SinglePlanningCalendar', 'appointmentResize', 'enableAppointmentsResize'], ['SinglePlanningCalendar', 'appointmentCreate', 'enableAppointmentsCreate'],
      ['u:FileUploader', 'typeMissmatch', 'fileType', 'csv'], ['u:FileUploader', 'fileSizeExceed', 'maximumFileSize', '5'], ['u:FileUploader', 'filenameLengthExceed', 'maximumFilenameLength', '20'],
      ['x:ObjectPageLayout', 'editHeaderButtonPress', 'showEditHeaderButton'], ['x:ObjectPageHeader', 'titleSelectorPress', 'showTitleSelector'],
      ['x:ObjectPageHeader', 'markLockedPress', 'markLocked'], ['x:ObjectPageHeader', 'markChangesPress', 'markChanges'],
    ]) {
      const off = view(`<${control} ${event}=".on"/>`);
      assert(off === `${event}:${prop}`, `${control}.${event} without ${prop} (${off || 'none'})`);
      const lit = view(`<${control} ${event}=".on" ${prop}="${on}"/>`);
      const bound = view(`<${control} ${event}=".on" ${prop}="{/X}"/>`);
      assert(!lit && !bound, `${control}.${event} with ${prop} on, or bound (${lit} ${bound})`);
    }
    assert(view('<u:FileUploader typeMissmatch=".on" mimeType="image/png"/>') === '', 'typeMissmatch over a mimeType');
    assert(view('<MessageStrip id="strip" close=".on"/>') === '', 'a MessageStrip with an id can be closed by close( )');
    assert(view('<StandardListItem detailPress=".on" type="Active"/>') === 'detailPress:type', 'detailPress of an Active item has no button');
  });

  section('event-without-enabling-property: a control that is on without being told', () => {
    assert(view('<MultiInput suggest=".on" suggestionItemSelected=".on"/>') === '', 'MultiInput declares showSuggestion true');
    assert(view('<MultiInput suggest=".on" showSuggestion="false"/>') === 'suggest:showSuggestion', 'a MultiInput that turns it off');
    assert(view('<List itemPress=".on"><ActionListItem text="x" press=".on"/></List>') === '', 'ActionListItem sets type Active in init( )');
    assert(view('<FacetFilterList selectionChange=".on"/>') === '', 'FacetFilterList sets mode MultiSelect in init( )');
  });

  section('event-without-enabling-property: press of a row that a click selects', () => {
    const rows = (list, item) => view(`<List ${list}><StandardListItem title="x" press=".on" ${item}/></List>`);
    assert(rows('mode="SingleSelectMaster"', 'type="Active"') === 'press:mode', 'SingleSelectMaster over an Active item');
    assert(rows('mode="SingleSelectMaster"', '') === 'press:mode', 'without a type the mode is still what has to change');
    assert(rows('mode="MultiSelect" includeItemInSelection="true"', 'type="DetailAndActive"') === 'press:mode', 'includeItemInSelection');
    assert(view('<Table mode="SingleSelectMaster"><items><ColumnListItem type="Active" press=".on"/></items></Table>') === 'press:mode', 'a Table, its items aggregation written out');
    assert(rows('mode="SingleSelectMaster"', 'type="Navigation"') === '', 'the arrow of a Navigation item still fires press');
    assert(rows('mode="SingleSelectMaster"', 'type="{/T}"') === '', 'a bound type may be Navigation');
    assert(rows('mode="MultiSelect"', 'type="Active"') === '', 'MultiSelect selects by its checkbox only');
    assert(rows('mode="{/MODE}"', 'type="Active"') === '', 'a bound mode');
    assert(view('<List mode="SingleSelectMaster"><ActionListItem text="x" press=".on"/></List>') === '', 'an ActionListItem is never selected');
    const f = checkXmlSource('<List xmlns="sap.m" mode="SingleSelectMaster"><StandardListItem press=".on" type="Active"/></List>', { render: false, file: 'x.fragment.xml' }).findings.find((x) => x.type === RULE);
    assert(/a click on the row select it instead .* wire selectionChange or itemPress on the list/.test(f?.message ?? ''), `the message (${f?.message})`);
  });
}
