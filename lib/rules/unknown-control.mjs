import { defineRule } from '../rule.mjs';
import { knownControl, memberNames } from '../ui5-meta.mjs';
import { caseMatch, nearMatch, nearNote } from '../suggest.mjs';

/* Legitimately absent from the snapshot: the view/fragment document roots,
 * and CustomData, which UI5 creates dynamically
 * (Element.getMetadata().getAggregation("customData").defaultClass) rather
 * than with an .extend() the generator could read. */
const BUILTIN = new Set([
  'sap.ui.core.mvc.View', 'sap.ui.core.FragmentDefinition', 'sap.ui.core.CustomData',
]);

/* The generated web-component wrappers (`sap.f.gen.ui5.webcomponents.dist.*`)
 * carry the names of the controls that wrap them and are named by no view. */
const INTERNAL = /\.gen\./;

function check({ node, full, data, knownLibs, ownerControl, namespaces = null, report }) {
  if (!full || knownControl(data, full) || BUILTIN.has(full)
      || !knownLibs.has(full.slice(0, full.lastIndexOf('.')))) return;
  // a typo'd control in a UI5 library the snapshot covers - the most
  // common generation error, worth failing fast without a browser
  const lib = full.slice(0, full.lastIndexOf('.'));
  const local = full.slice(lib.length + 1);
  /* …or the name is RIGHT and the library is not: `ObjectPageLayout` written
   * without its `ns` resolves to sap.m, a `Title` inside a SimpleForm to
   * sap.ui.layout.form. The exact name in another library of the snapshot
   * is named in the message - with the prefix this element's scope declares
   * for that library, when there is one and the candidate is the only one.
   * Never a fix: which library was meant is the author's to say, and the
   * prefix may still have to be declared. It is read FIRST: a name spelled
   * exactly like a control elsewhere is not also offered as a case slip of
   * a name here (`form:Title` inside a SimpleForm was fixed to the form's
   * `title` aggregation, where `core:Title` was meant) - two readings are
   * no fix. */
  const elsewhere = Object.keys(data)
    .filter((k) => k !== full && k.endsWith(`.${local}`) && !INTERNAL.test(k));
  /* did you mean: the one control of the SAME library that is this
   * name up to case — `button` for `Button`. Same library only, so the
   * local name the source writes is what the fix rewrites. */
  /* …or the one AGGREGATION of the owning control it is up to case:
   * in UI5 XML the first letter decides — `Content` is a control that
   * does not exist, `content` the aggregation that was meant. */
  const ownerAggs = ownerControl && knownControl(data, ownerControl.control)
    ? memberNames(data, ownerControl.control, ['aggregations', 'associations']) : [];
  const libControls = Object.keys(data)
    .filter((k) => k.startsWith(`${lib}.`) && !k.slice(lib.length + 1).includes('.'))
    .map((k) => k.slice(lib.length + 1));
  const suggestion = elsewhere.length ? null : caseMatch(local, [...libControls, ...ownerAggs]);
  // the nearest control of the same library, for the message only
  const near = suggestion || elsewhere.length ? null : nearMatch(local, libControls);
  let prefix = null;
  if (elsewhere.length === 1 && namespaces) {
    const home = elsewhere[0].slice(0, -local.length - 1);
    // for…in on purpose: a scope inherits the declarations around it
    for (const p in namespaces) if (namespaces[p] === home && (prefix === null || p === '')) prefix = p;
  }
  report({
    control: full, offset: node.offset,
    ...(suggestion ? { written: local, suggestion } : {}),
    ...(near ? { near } : {}),
    ...(elsewhere.length ? { elsewhere: elsewhere.join(', ') } : {}),
    ...(prefix !== null ? { prefix } : {}),
  });
}

/* "the name is right, the library is not" - see `elsewhere` in check( ) */
function elsewhereNote(f) {
  if (!f.elsewhere) return null;
  if (f.elsewhere.includes(',')) return `the name exists as ${f.elsewhere}: wrong namespace?`;
  const home = f.elsewhere.slice(0, f.elsewhere.lastIndexOf('.'));
  const how = f.prefix === undefined ? `no prefix is declared for ${home} here`
    : f.prefix === '' ? `${home} is the default namespace here: write it without a prefix`
      : `declared here as ${f.prefix}`;
  return `it is ${f.elsewhere}: wrong namespace (${how})`;
}

export default defineRule({
  id: 'unknown-control',
  severity: 'error',
  category: 'metadata',
  scope: 'node',
  fixable: true,
  message: (f) => `control ${f.control} does not exist in UI5 — ${elsewhereNote(f) ?? 'typo?'}${nearNote(f)}` + (f.suggestion ? ` — did you mean ${f.suggestion}?` : ''),
  check,
});
