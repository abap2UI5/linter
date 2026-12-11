import { defineRule } from '../rule.mjs';
import { abapModel } from '../abap-model.mjs';
import { isA } from '../ui5-meta.mjs';

/* A property the control writes back when the user acts on it, bound to an
 * attribute the class declares READ-ONLY. READ-ONLY lets every other class
 * read the attribute and only its own class write it; the framework writes
 * the user's edit back from outside (a dynamic ASSIGN in
 * z2ui5_cl_ui5_srv_model_in). Since abap2UI5 #3129 that write is skipped and
 * traced (check_attri_read_only) - the user types, the attribute keeps its
 * old value; before, it was MOVE_TO_LIT_NOTALLOWED_NODATA. The transpiled
 * runtime knows no write protection, so every test without a system passes.
 *
 * Per family, most specific first: only the properties a control changes on
 * user action. A display property bound to a READ-ONLY attribute is right
 * (the corpora hold five), and `state` of an ObjectStatus is no Switch's.
 * Not judged: a control with a literal editable or enabled "false", an
 * attribute behind a data reference (`mr_x->*` resolves to no path), an
 * attribute this source does not declare (a superclass outside the run -
 * unknown is not read-only). A component of a READ-ONLY structure is the
 * structure's. */
const EDITABLE = [
  { base: 'sap.m.InputBase', props: ['value', 'dateValue', 'secondDateValue', 'selectedKey', 'selectedKeys'] },
  { base: 'sap.m.SearchField', props: ['value'] },
  { base: 'sap.m.CheckBox', props: ['selected'] },
  { base: 'sap.m.RadioButtonGroup', props: ['selectedIndex'] },
  { base: 'sap.m.RadioButton', props: ['selected'] },
  { base: 'sap.m.Switch', props: ['state'] },
  { base: 'sap.m.ToggleButton', props: ['pressed'] },
  { base: 'sap.m.Select', props: ['selectedKey'] },
  { base: 'sap.m.SegmentedButton', props: ['selectedKey'] },
  { base: 'sap.m.RangeSlider', props: ['value', 'value2', 'range'] },
  { base: 'sap.m.Slider', props: ['value'] },
  { base: 'sap.m.StepInput', props: ['value'] },
  { base: 'sap.m.RatingIndicator', props: ['value'] },
  { base: 'sap.m.IconTabBar', props: ['selectedKey'] },
  { base: 'sap.m.IconTabHeader', props: ['selectedKey'] },
  { base: 'sap.m.ListItemBase', props: ['selected'] },
];

/* The first segment of the one absolute path a binding names - `{/MS_X/F}`
 * or a binding info with one `path: '/…'` - lower case, or null. */
function boundRoot(value) {
  const v = String(value).trim();
  const simple = /^\{\s*\/(\w+)(?:\/[\w/]*)?\s*\}$/.exec(v);
  if (simple) return simple[1].toLowerCase();
  if (!v.startsWith('{') || v.startsWith('{=') || v.includes('parts')) return null;
  const paths = [...v.matchAll(/'?path'?\s*:\s*'\/(\w+)(?:\/[\w/]*)?'/g)];
  return paths.length === 1 ? paths[0][1].toLowerCase() : null;
}

function check({ attr, data, full, member, node, offset, source, value, report }) {
  if (!source || member?.set !== 'properties') return;
  const fam = EDITABLE.find((f) => isA(data, full, f.base));
  if (!fam?.props.includes(attr)) return;
  const off = (n) => node.attrs.some(([a, v]) => a === n && String(v).trim() === 'false');
  if (off('editable') || off('enabled')) return;
  const root = boundRoot(value);
  if (!root) return;
  const definition = abapModel(source).classes.find((c) => c.part === 'definition');
  const decl = definition?.attributes.find((a) => a.name === root);
  if (!decl || decl.kind !== 'data' || !decl.readOnly) return;
  report({ control: full, member: attr, value: root, offset });
}

export default defineRule({
  id: 'binding-to-read-only',
  severity: 'warning',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} ${f.member} is bound to ${f.value}, which is READ-ONLY — the framework writes the user's edit back from outside the class, which READ-ONLY forbids: on a system the edit is dropped (MOVE_TO_LIT_NOTALLOWED_NODATA before abap2UI5 #3129), while the transpiled runtime takes it. Drop READ-ONLY, or bind a property that only shows the value`,
  check,
});
