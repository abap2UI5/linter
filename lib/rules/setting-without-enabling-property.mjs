import { defineRule } from '../rule.mjs';
import { chain, isA, isAggregationTag, switchState } from '../ui5-meta.mjs';

/* A setting UI5 reads only while another property of the same control is on,
 * written where that property is off: the view loads, nothing is logged and
 * the setting does nothing - suggestion items no popup ever shows, a
 * growingThreshold over a list that renders every row. The counterpart of
 * event-without-enabling-property for properties and aggregations.
 *
 * Hand-kept for the same reason: no metadata says it. Each row was read in
 * the OpenUI5 1.154 sources and run in a browser with the switch off and on.
 * An absent switch stands at the control's own declared default
 * (`switchState`), which is what leaves sap.m.MultiInput out - its
 * showSuggestion is on. `except` are the controls that switch it on in their
 * init( ).
 *
 * Deliberately not here: suggestionItems of a SearchField (the app has to
 * open the popup itself, so the property is not the whole story), and a
 * property written with the value it has anyway (`when`) - growingScrollToLoad
 * "false" beside no growing promises nothing. */
const GROWS_BY_INIT = ['sap.m.FacetFilterList', 'sap.m.GrowingList'];
const TRUE = (v) => v === 'true';
const ROWS = [
  ...['suggestionItems', 'suggestionRows'].map((setting) => (
    { base: 'sap.m.Input', setting, prop: 'showSuggestion', effect: 'typing opens no suggestion list' })),
  { base: 'sap.m.Input', setting: 'valueHelpOnly', when: TRUE, prop: 'showValueHelp', effect: 'the field stays open for typing and shows no value help' },
  { base: 'sap.m.ListBase', setting: 'growingThreshold', prop: 'growing', except: GROWS_BY_INIT, effect: 'every row the list gets is rendered at once' },
  { base: 'sap.m.ListBase', setting: 'growingScrollToLoad', when: TRUE, prop: 'growing', except: GROWS_BY_INIT, effect: 'scrolling loads nothing' },
  { base: 'sap.m.Panel', setting: 'expanded', when: (v) => v === 'false', prop: 'expandable', effect: 'the panel stays open' },
  { base: 'sap.ui.table.Table', setting: 'rowActionTemplate', prop: 'rowActionCount', on: (v) => v !== '' && v !== '0', effect: 'the row actions are never shown' },
];

const isControl = (c) => c.name !== null && !isAggregationTag(c.name);
const bare = (c) => String(c.name).replace(/^.*:/, '');

/* Where the setting is written on this node - as an attribute, as an
 * aggregation tag holding something, or as the children of the default
 * aggregation - as an offset, or null. A value the reconstructor could not
 * follow is written all the same, unless the row asks for a certain one. */
function writtenAt(data, full, node, { setting, when }) {
  const attr = node.attrs.find(([n]) => n === setting);
  if (attr) return !when || when(String(attr[1]).trim()) ? (attr[2] ?? node.offset ?? 0) : null;
  if (when) return null;
  if (node.unresolvedAttrs?.has(setting)) return node.unresolvedAt?.get(setting) ?? node.offset ?? 0;
  const tag = node.children.find((c) => c.name !== null && isAggregationTag(c.name) && bare(c) === setting);
  if (tag) return tag.children.some(isControl) ? (tag.offset ?? node.offset ?? 0) : null;
  const byDefault = [...chain(data, full)].map(([, m]) => m.defaultAggregation).find(Boolean) === setting;
  const child = byDefault && node.children.find(isControl);
  return child ? (child.offset ?? node.offset ?? 0) : null;
}

/* A column is judged from its table: with autoPopinMode the table sets
 * demandPopin and minScreenWidth on every column itself. */
function checkColumns({ data, node, resolve, report }) {
  const tag = node.children.find((c) => c.name !== null && isAggregationTag(c.name) && bare(c) === 'columns');
  for (const column of tag ? tag.children.filter(isControl) : []) {
    const control = resolve(column);
    if (!control || !isA(data, control, 'sap.m.Column')) continue;
    const literal = (prop) => column.attrs.find(([n]) => n === prop);
    const demand = literal('demandPopin');
    const display = literal('popinDisplay');
    if (demand && switchState(data, control, column, 'demandPopin') === 'on'
      && switchState(data, control, column, 'minScreenWidth', (v) => v !== '') === 'off') {
      report({ control, member: 'demandPopin', value: 'minScreenWidth', offset: demand[2] ?? column.offset });
    } else if (display && switchState(data, control, column, 'demandPopin') === 'off') {
      report({ control, member: 'popinDisplay', value: 'demandPopin', offset: display[2] ?? column.offset });
    }
  }
}

function check({ data, full, node, resolve, report }) {
  if (!full) return;
  for (const row of ROWS) {
    if (!isA(data, full, row.base) || row.except?.some((e) => isA(data, full, e))) continue;
    const at = writtenAt(data, full, node, row);
    if (at === null || switchState(data, full, node, row.prop, row.on) !== 'off') continue;
    report({ control: full, member: row.setting, value: row.prop, offset: at });
  }
  if (isA(data, full, 'sap.m.Table') && switchState(data, full, node, 'autoPopinMode') === 'off') {
    checkColumns({ data, node, resolve, report });
  }
}

const COLUMN = {
  demandPopin: ['minScreenWidth is not set', 'the column never moves into the pop-in', 'set minScreenWidth to the width below which it should (Tablet)'],
  popinDisplay: ['demandPopin is not true', 'the column never moves into the pop-in', 'set demandPopin to true and minScreenWidth'],
};

function message(f) {
  const row = ROWS.find((r) => r.setting === f.member && r.prop === f.value);
  const [why, effect, how] = COLUMN[f.member] ?? (row?.on
    ? [`${f.value} is not set`, row.effect, `set ${f.value}`]
    : [`${f.value} is not true`, row?.effect ?? 'it does nothing', `set ${f.value} to true`]);
  return `${f.control} sets ${f.member}, but ${why} — ${effect}, and nothing is logged; ${how}, or drop ${f.member}`;
}

export default defineRule({
  id: 'setting-without-enabling-property',
  severity: 'hint',
  category: 'metadata',
  scope: 'node',
  message,
  check,
});
