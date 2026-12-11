import { defineRule } from '../rule.mjs';
import { isA, isAggregationTag } from '../ui5-meta.mjs';

/* An event wired on a control whose property that switches the event on is
 * absent or a literal that switches it off. Each default is the off
 * position, so the handler is dead code - nothing logged, the view renders.
 * A hint, as event-on-disabled-control: a 1:1 port may demonstrate the off
 * state on purpose.
 *
 * The table is hand-kept: the metadata knows a property's default, not which
 * event hangs on it (read in OpenUI5 1.154: Page renders the nav button
 * under showNavButton; Input shows the value help icon under showValueHelp
 * and fires suggest under showSuggestion; ListItemBase fires press under
 * hasActiveType( ); ListBase's itemPress "unless the items type property is
 * Inactive"). A control that switches the property on in its own init( ) is
 * an exception - the metadata default is its parent's and wrong for it:
 * sap.m.MultiInput (showValueHelp true) and the NotificationListBase family
 * (type Active). A new row needs the control's init( ) read first.
 *
 * Present is anything but absent or an off literal: a binding or a value the
 * reconstructor dropped (`unresolvedAttrs`) can be on at runtime. itemPress
 * is judged only over items THIS document holds - built elsewhere is
 * unknown, not Inactive. */
const ACTIVE_TYPES = new Set(['Active', 'Navigation', 'DetailAndActive']);
const ROWS = [
  { base: 'sap.m.Page', event: 'navButtonPress', prop: 'showNavButton', on: (v) => v === 'true' },
  { base: 'sap.m.Input', event: 'valueHelpRequest', prop: 'showValueHelp', on: (v) => v === 'true', except: ['sap.m.MultiInput'] },
  { base: 'sap.m.Input', event: 'suggest', prop: 'showSuggestion', on: (v) => v === 'true' },
  { base: 'sap.m.Input', event: 'suggestionItemSelected', prop: 'showSuggestion', on: (v) => v === 'true' },
  { base: 'sap.m.ListItemBase', event: 'press', prop: 'type', on: (v) => ACTIVE_TYPES.has(v), except: ['sap.m.NotificationListBase'] },
  { base: 'sap.m.ListBase', event: 'selectionChange', prop: 'mode', on: (v) => v !== '' && v !== 'None' },
  { base: 'sap.m.ListBase', event: 'delete', prop: 'mode', on: (v) => v === 'Delete' },
];

/* 'on' | 'off' | 'unknown' for property `prop` of `node` under `on` */
function stateOf(node, prop, on) {
  if (node.unresolvedAttrs?.has(prop)) return 'unknown';
  const a = node.attrs.find(([n]) => n === prop);
  if (!a) return 'off';
  const v = String(a[1]).trim();
  if (v.startsWith('{')) return 'unknown';
  return on(v) ? 'on' : 'off';
}

function check({ data, full, node, resolve, report }) {
  if (!full) return;
  const wired = (event) => node.attrs.find(([a]) => a === event) ?? (node.unresolvedAttrs?.has(event) ? [event, '', node.unresolvedAt?.get(event)] : null);
  for (const row of ROWS) {
    if (!isA(data, full, row.base) || row.except?.some((e) => isA(data, full, e))) continue;
    const w = wired(row.event);
    if (!w || stateOf(node, row.prop, row.on) !== 'off') continue;
    report({ control: full, member: row.event, value: row.prop, offset: w[2] ?? node.offset });
  }
  /* itemPress: every item of this document Inactive. The items are the
   * control children of an `items` aggregation tag, or the controls written
   * directly (items is ListBase's default aggregation). */
  if (isA(data, full, 'sap.m.ListBase')) {
    const w = wired('itemPress');
    if (!w) return;
    const tag = node.children.find((c) => c.name === 'items');
    const direct = node.children.filter((c) => c.name !== null && !isAggregationTag(c.name));
    const items = [...(tag ? tag.children.filter((c) => c.name !== null && !isAggregationTag(c.name)) : []), ...direct];
    if (!items.length) return;
    for (const item of items) {
      const cls = resolve(item);
      if (!cls || !isA(data, cls, 'sap.m.ListItemBase') || isA(data, cls, 'sap.m.NotificationListBase')) return;
      if (stateOf(item, 'type', (v) => ACTIVE_TYPES.has(v)) !== 'off') return;
    }
    report({ control: full, member: 'itemPress', value: 'type', offset: w[2] ?? node.offset });
  }
}

const NEEDS = {
  showNavButton: 'showNavButton is not true',
  showValueHelp: 'showValueHelp is not true',
  showSuggestion: 'showSuggestion is not true',
  mode: 'its mode does not allow it',
  type: 'the item type is Inactive (the default)',
};

export default defineRule({
  id: 'event-without-enabling-property',
  severity: 'hint',
  category: 'frontend-wires',
  scope: 'node',
  message: (f) => `${f.control} wires ${f.member}, but ${NEEDS[f.value] ?? `${f.value} is off`} — the event never fires and the handler is dead; set ${f.value} ${f.value === 'type' ? 'to Active or Navigation' : f.value === 'mode' ? (f.member === 'delete' ? 'to Delete' : 'to a selection mode') : 'to true'}`,
  check,
});
