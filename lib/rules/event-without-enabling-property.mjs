import { defineRule } from '../rule.mjs';
import { isA, isAggregationTag, switchState } from '../ui5-meta.mjs';

/* An event wired on a control whose property that switches the event on is
 * absent or a literal that switches it off: the handler is dead code -
 * nothing logged, the view renders. A hint, as event-on-disabled-control: a
 * 1:1 port may demonstrate the off state on purpose.
 *
 * The table is hand-kept: the metadata knows a property's default, not which
 * event hangs on it. Every row was read in the OpenUI5 1.154 sources, and all
 * but the planning calendar and sap.uxap ones were also used in a browser with
 * the switch off and on: the event arrived only with it on.
 *
 * An absent property stands at the default the control's own class declares
 * (sap.m.MultiInput redeclares showSuggestion as true, where its parent Input
 * says false). One a control sets in its init( ) is not in the metadata, so
 * it is an exception here: sap.m.MultiInput (showValueHelp true), the
 * NotificationListBase family and sap.m.ActionListItem (type Active),
 * sap.m.FacetFilterList (mode MultiSelect). A new row needs the init( ) of
 * the control AND of its subclasses read first.
 *
 * Present is anything but absent or an off literal: a binding or a value the
 * reconstructor dropped (`unresolvedAttrs`) can be on at runtime. itemPress
 * is judged only over items THIS document holds - built elsewhere is
 * unknown, not Inactive. */
const TRUE = (v) => v === 'true';
const WRITTEN = (v) => v !== '' && v !== '0';
const ACTIVE_TYPES = new Set(['Active', 'Navigation', 'DetailAndActive']);
const ACTIVE_BY_INIT = ['sap.m.NotificationListBase', 'sap.m.ActionListItem'];
const ROWS = [
  { base: 'sap.m.Page', event: 'navButtonPress', prop: 'showNavButton' },
  { base: 'sap.m.Input', event: 'valueHelpRequest', prop: 'showValueHelp', except: ['sap.m.MultiInput'] },
  { base: 'sap.m.Input', event: 'suggest', prop: 'showSuggestion' },
  { base: 'sap.m.Input', event: 'suggestionItemSelected', prop: 'showSuggestion' },
  { base: 'sap.m.SearchField', event: 'suggest', prop: 'enableSuggestions' },
  { base: 'sap.m.ListItemBase', event: 'press', prop: 'type', on: (v) => ACTIVE_TYPES.has(v), except: ACTIVE_BY_INIT },
  { base: 'sap.m.ListItemBase', event: 'detailPress', prop: 'type', on: (v) => v.startsWith('Detail') },
  { base: 'sap.m.ListBase', event: 'selectionChange', prop: 'mode', on: (v) => v !== '' && v !== 'None', except: ['sap.m.FacetFilterList'] },
  { base: 'sap.m.ListBase', event: 'delete', prop: 'mode', on: (v) => v === 'Delete' },
  { base: 'sap.m.ObjectStatus', event: 'press', prop: 'active' },
  { base: 'sap.m.ObjectNumber', event: 'press', prop: 'active' },
  { base: 'sap.m.Toolbar', event: 'press', prop: 'active' },
  { base: 'sap.m.ObjectIdentifier', event: 'titlePress', prop: 'titleActive' },
  { base: 'sap.m.ObjectHeader', event: 'titlePress', prop: 'titleActive' },
  { base: 'sap.m.ObjectHeader', event: 'introPress', prop: 'introActive' },
  { base: 'sap.m.ObjectHeader', event: 'iconPress', prop: 'iconActive' },
  /* close( ) fires it as well, and an app can call that by id */
  { base: 'sap.m.MessageStrip', event: 'close', prop: 'showCloseButton', unlessId: true },
  { base: 'sap.m.Panel', event: 'expand', prop: 'expandable' },
  { base: 'sap.m.TabContainer', event: 'addNewButtonPress', prop: 'showAddNewButton' },
  ...['sap.m.PlanningCalendarRow', 'sap.m.SinglePlanningCalendar'].flatMap((base) => [
    { base, event: 'appointmentDrop', prop: 'enableAppointmentsDragAndDrop' },
    { base, event: 'appointmentResize', prop: 'enableAppointmentsResize' },
    { base, event: 'appointmentCreate', prop: 'enableAppointmentsCreate' },
  ]),
  { base: 'sap.ui.unified.FileUploader', event: 'typeMissmatch', prop: 'fileType', or: 'mimeType', on: WRITTEN },
  { base: 'sap.ui.unified.FileUploader', event: 'fileSizeExceed', prop: 'maximumFileSize', on: WRITTEN },
  { base: 'sap.ui.unified.FileUploader', event: 'filenameLengthExceed', prop: 'maximumFilenameLength', on: WRITTEN },
  { base: 'sap.uxap.ObjectPageLayout', event: 'editHeaderButtonPress', prop: 'showEditHeaderButton' },
  { base: 'sap.uxap.ObjectPageHeader', event: 'titleSelectorPress', prop: 'showTitleSelector' },
  { base: 'sap.uxap.ObjectPageHeader', event: 'markLockedPress', prop: 'markLocked' },
  { base: 'sap.uxap.ObjectPageHeader', event: 'markChangesPress', prop: 'markChanges' },
];

const isControl = (c) => c.name !== null && !isAggregationTag(c.name);

/* The items a list holds in this document: the control children of an
 * `items` aggregation tag, or the controls written directly (items is
 * ListBase's default aggregation). */
function itemsOf(node) {
  const tag = node.children.find((c) => c.name !== null && String(c.name).replace(/^.*:/, '') === 'items');
  return [...(tag ? tag.children.filter(isControl) : []), ...node.children.filter(isControl)];
}

/* Whether a click on a row of this list selects it INSTEAD of pressing it
 * (ListItemBase.isIncludedIntoSelection): under SingleSelectMaster, or under
 * another selection mode with includeItemInSelection. Literals only. */
function selectsOnClick(node) {
  const literal = (prop) => String(node.attrs.find(([n]) => n === prop)?.[1] ?? '').trim();
  const mode = literal('mode');
  return mode === 'SingleSelectMaster'
    || (['SingleSelect', 'SingleSelectLeft', 'MultiSelect'].includes(mode) && literal('includeItemInSelection') === 'true');
}

function check({ data, full, node, resolve, rowsThatSelect, report }) {
  if (!full) return;
  const wired = (event) => node.attrs.find(([a]) => a === event) ?? (node.unresolvedAttrs?.has(event) ? [event, '', node.unresolvedAt?.get(event)] : null);
  const isList = isA(data, full, 'sap.m.ListBase');
  if (isList && selectsOnClick(node)) {
    for (const item of itemsOf(node)) rowsThatSelect.add(item);
  }
  for (const row of ROWS) {
    if (!isA(data, full, row.base) || row.except?.some((e) => isA(data, full, e))) continue;
    const w = wired(row.event);
    if (!w || (row.unlessId && (node.unresolvedAttrs?.has('id') || node.attrs.some(([n]) => n === 'id')))) continue;
    const at = w[2] ?? node.offset;
    const state = switchState(data, full, node, row.prop, row.on ?? TRUE);
    /* A row that selects on click fires no press whatever its type - asked
     * first, because "set the type to Active" would not help there. Only
     * Navigation keeps one: its arrow is a button that fires press itself. */
    if (row.event === 'press' && row.prop === 'type' && rowsThatSelect.has(node) && !isA(data, full, 'sap.m.GroupHeaderListItem')
      && (state === 'off' || node.attrs.some(([n, v]) => n === 'type' && /^(Active|DetailAndActive)$/.test(String(v).trim())))) {
      report({ control: full, member: row.event, value: 'mode', offset: at });
      continue;
    }
    if (state !== 'off' || (row.or && switchState(data, full, node, row.or, row.on) !== 'off')) continue;
    report({ control: full, member: row.event, value: row.prop, offset: at });
  }
  /* itemPress: every item of this document Inactive */
  if (isList) {
    const w = wired('itemPress');
    if (!w) return;
    const items = itemsOf(node);
    if (!items.length) return;
    for (const item of items) {
      const cls = resolve(item);
      if (!cls || !isA(data, cls, 'sap.m.ListItemBase') || ACTIVE_BY_INIT.some((c) => isA(data, cls, c))) return;
      if (switchState(data, cls, item, 'type', (v) => ACTIVE_TYPES.has(v)) !== 'off') return;
    }
    report({ control: full, member: 'itemPress', value: 'type', offset: w[2] ?? node.offset });
  }
}

const NEEDS = {
  mode: ['its mode does not allow it', (f) => (f.member === 'delete' ? 'set mode to Delete' : 'set mode to a selection mode')],
  type: ['the item type is Inactive (the default)', () => 'set type to Active or Navigation'],
  fileType: ['neither fileType nor mimeType is set', () => 'set fileType or mimeType'],
  maximumFileSize: ['maximumFileSize is not set', () => 'set maximumFileSize'],
  maximumFilenameLength: ['maximumFilenameLength is not set', () => 'set maximumFilenameLength'],
};

function message(f) {
  if (f.member === 'press' && f.value === 'mode') {
    return `${f.control} wires press, but the list's mode makes a click on the row select it instead — the event never fires and the handler is dead; wire selectionChange or itemPress on the list`;
  }
  const [why, how] = f.member === 'detailPress'
    ? ['its type shows no detail button', () => 'set type to Detail or DetailAndActive']
    : NEEDS[f.value] ?? [`${f.value} is not true`, () => `set ${f.value} to true`];
  return `${f.control} wires ${f.member}, but ${why} — the event never fires and the handler is dead; ${how(f)}`;
}

export default defineRule({
  id: 'event-without-enabling-property',
  severity: 'hint',
  category: 'frontend-wires',
  scope: 'node',
  message,
  check,
});
