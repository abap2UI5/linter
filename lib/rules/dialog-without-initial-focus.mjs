import { defineRule } from '../rule.mjs';
import { isA, isBinding } from '../ui5-meta.mjs';
import { walkTree } from '../tree.mjs';

/* What a popup focuses when it opens without `initialFocus` (the same code
 * in 1.71 and 1.154):
 *   - sap.m.Dialog (`_getFocusDomRef`): the first focusable element of its
 *     custom header, its subHeader, its content, then its buttons - and it
 *     focuses an input there only where UI5 classifies the device as
 *     DESKTOP (`Device.system.desktop`); on a phone or tablet it focuses the
 *     dialog itself. A Windows touch terminal or scanner is a desktop to UI5.
 *   - sap.m.Popover (`_getInitialFocusId`, applied in `_handleOpened` on
 *     every device): a visible begin/end button first, then the first
 *     focusable element of its content.
 * A focused input opens the on-screen keyboard. */
const POPUPS = ['sap.m.Dialog', 'sap.m.Popover', 'sap.m.ResponsivePopover'];
/* Controls that open a keyboard when focused: every InputBase (Input,
 * TextArea, MultiInput, MaskInput, the date and time pickers, ComboBox,
 * MultiComboBox) plus the two that are no InputBase. */
const KEYBOARD = ['sap.m.InputBase', 'sap.m.SearchField', 'sap.m.StepInput'];
/* What the search walks THROUGH: controls nothing focuses, and containers
 * whose focusable element is one of their children. Any other control ends
 * the search without a verdict - a Button, a Select, an IconTabHeader, a
 * list's rows take the focus themselves, and a control this list does not
 * know may as well (rule 5: unknown is not missing). */
const STATIC = ['sap.m.Text', 'sap.m.Label', 'sap.m.Title', 'sap.ui.core.Title', 'sap.ui.core.InvisibleText', 'sap.m.ToolbarSpacer',
  'sap.m.ToolbarSeparator', 'sap.m.ObjectNumber', 'sap.m.ProgressIndicator'];
const CONTAINERS = ['sap.m.FlexBox', 'sap.m.ScrollContainer', 'sap.m.Toolbar', 'sap.m.Bar', 'sap.m.Panel', 'sap.ui.layout.VerticalLayout',
  'sap.ui.layout.HorizontalLayout', 'sap.ui.layout.Grid', 'sap.ui.layout.FixFlex', 'sap.ui.layout.BlockLayout', 'sap.ui.layout.BlockLayoutRow',
  'sap.ui.layout.BlockLayoutCell', 'sap.ui.layout.form.Form', 'sap.ui.layout.form.SimpleForm', 'sap.ui.layout.form.FormContainer',
  'sap.ui.layout.form.FormElement'];
/* A list or table renders its toolbars first - the consumer app's case,
 * a SearchField in a table's headerToolbar - and its rows (or its no-data
 * row) after them, which are focusable. */
const LIST = 'sap.m.ListBase';
const LIST_FIRST = new Set(['headerToolbar', 'infoToolbar']);
/* Aggregations that render nothing inside the control. */
const UNRENDERED = new Set(['dependents', 'customData', 'layoutData', 'tooltip', 'dragDropConfig']);
/* The Dialog's aggregations in the order it looks for a focus target, the
 * default aggregation (`content`, also a bare child) among them. */
const DIALOG_ORDER = { customHeader: 0, subHeader: 1, content: 2, buttons: 3, beginButton: 3, endButton: 3, footer: 3 };
const POPOVER_ORDER = { content: 0 };
const STOP = { name: '#stop', attrs: [], children: [] };

const localOf = (name) => String(name).slice(String(name).indexOf(':') + 1);
const isAggregationTag = (node) => /^[a-z]/.test(localOf(node.name));
/* a literal value of an attribute, or null - bound or unresolved is unknown */
const literal = (node, attr) => {
  const v = node.attrs.find(([a]) => a === attr)?.[1];
  return v === undefined || isBinding(v) || node.unresolvedAttrs?.has(attr) ? null : String(v).trim().toLowerCase();
};
const written = (node, attr) => node.attrs.some(([a]) => a === attr) || Boolean(node.unresolvedAttrs?.has(attr));

/* The first control the popup would focus, walked in its order: the input
 * as { control, offset }, `null` for a verdict of "not an input" or none. */
function firstFocus(data, resolve, groups) {
  let first;
  for (const start of groups.flat()) {
    walkTree((walk, n) => {
      if (first !== undefined || n.name === null) return;
      if (n === STOP) { first = null; return; }
      if (isAggregationTag(n)) {
        if (!UNRENDERED.has(localOf(n.name))) for (const c of n.children) walk(c);
        return;
      }
      const control = resolve(n);
      if (POPUPS.some((p) => control && isA(data, control, p))) return; // a popup of its own
      if (literal(n, 'visible') === 'false') return;
      const is = (types) => control && types.some((t) => isA(data, control, t));
      if (is(KEYBOARD)) {
        if (literal(n, 'enabled') === 'false') return; // not focusable
        // a read-only field takes the focus and opens no keyboard
        first = literal(n, 'editable') === 'false' ? null : { control, offset: n.offset };
        return;
      }
      if (is(STATIC)) return;
      if (is([LIST])) {
        for (const c of n.children) if (c.name !== null && LIST_FIRST.has(localOf(c.name))) walk(c);
        walk(STOP);
        return;
      }
      // an expandable Panel's header and an active Toolbar are focusable
      if (is(CONTAINERS) && !(written(n, 'expandable') && literal(n, 'expandable') !== 'false')
          && !(written(n, 'active') && literal(n, 'active') !== 'false')) {
        for (const c of n.children) walk(c);
        return;
      }
      first = null;
    }, start);
    if (first !== undefined) break;
  }
  return first ?? null;
}

function check({ data, full, node, resolve, report }) {
  if (!full || !POPUPS.some((p) => isA(data, full, p))) return;
  if (written(node, 'initialFocus')) return;
  const isDialog = isA(data, full, 'sap.m.Dialog');
  const order = isDialog ? DIALOG_ORDER : POPOVER_ORDER;
  const groups = [];
  for (const child of node.children) {
    if (child.name === null) continue;
    const agg = isAggregationTag(child) ? localOf(child.name) : 'content';
    // a Popover focuses a begin/end button before anything in its content
    if (!isDialog && (agg === 'beginButton' || agg === 'endButton') && child.children.some((c) => c.name !== null)) return;
    if (agg in order) (groups[order[agg]] ??= []).push(child);
  }
  const first = firstFocus(data, resolve, groups.filter(Boolean));
  if (first) report({ control: full, member: 'initialFocus', value: first.control, offset: node.offset });
}

export default defineRule({
  id: 'dialog-without-initial-focus',
  severity: 'hint',
  category: 'data',
  scope: 'node',
  optIn: true,
  message: (f) => `${f.control} has no initialFocus, so it opens with the focus in its ${String(f.value ?? 'first field').split('.').pop()} — on a touch device that brings up the on-screen keyboard with every popup; point initialFocus at the popup's own id or a button`,
  check,
});
