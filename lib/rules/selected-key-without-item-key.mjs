import { defineRule } from '../rule.mjs';
import { chain, isA, isAggregationTag, isBinding, memberOf } from '../ui5-meta.mjs';

/* A control whose `selectedKey` (`selectedKeys` of a MultiComboBox) is bound,
 * with items in this document that are all written without `key`: the item
 * template of a bound aggregation, or every literal item. Every item then has
 * the same empty key (sap.ui.core.Item key, defaultValue null), so the bound
 * attribute cannot tell them apart - whatever the user picks, the backend
 * reads an initial value. The view loads and shows the texts.
 *
 * Not judged: an item whose key the reconstructor could not resolve (a loop
 * variable, a constant of another class - `unresolvedAttrs`, a key all the
 * same: nine of the first detector's hits), an item type that has no key
 * property (IconTabSeparator), an item whose control is not known, a control
 * whose items this document does not hold, a literal selectedKey (nothing
 * reads it back), selectedItem / selectedIndex. Some items with a key and some
 * without are left out of this first cut. */
const FAMILIES = [
  { base: 'sap.m.MultiComboBox', prop: 'selectedKeys' },
  { base: 'sap.m.ComboBox', prop: 'selectedKey' },
  { base: 'sap.m.Select', prop: 'selectedKey' },
  { base: 'sap.m.SegmentedButton', prop: 'selectedKey' },
  { base: 'sap.m.IconTabBar', prop: 'selectedKey' },
];

function check({ data, full, node, resolve, report }) {
  if (!full) return;
  const fam = FAMILIES.find((f) => isA(data, full, f.base));
  if (!fam) return;
  const sk = node.attrs.find(([a]) => a === fam.prop);
  if (!sk || !isBinding(sk[1])) return;
  const controls = (n) => n.children.filter((c) => c.name !== null && !isAggregationTag(c.name));
  const tag = node.children.find((c) => c.name === 'items');
  const defAgg = [...chain(data, full)].map(([, m]) => m.defaultAggregation).find(Boolean);
  const items = [...(tag ? controls(tag) : []), ...(defAgg === 'items' ? controls(node) : [])];
  // an item whose name could not be read may be the one that carries the key
  if ([node, ...(tag ? [tag] : [])].some((n) => n.children.some((c) => c.unresolvedName))) return;
  let keyed = 0;
  for (const item of items) {
    const cls = resolve(item);
    if (!cls || !data[cls]) return;
    if (!memberOf(data, cls, 'key', ['properties'])) continue;
    if (item.attrs.some(([a]) => a === 'key') || item.unresolvedAttrs?.has('key')) return;
    keyed++;
  }
  if (!keyed) return;
  report({ control: full, member: fam.prop, offset: sk[2] ?? node.offset });
}

export default defineRule({
  id: 'selected-key-without-item-key',
  severity: 'warning',
  category: 'data',
  scope: 'node',
  message: (f) => `${f.control} ${f.member} is bound, but no item of it carries a key — every item has the same empty key, so whatever the user picks the bound attribute reads initial; write key on the items (key = \`{KEY}\` in a template)`,
  check,
});
