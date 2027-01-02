/*
 * nested-view — the nest_view_display( ) / nest2_view_display( ) calls of a
 * class, and what the anchor control each one names can take.
 *
 * The frontend (displayNestedView in core/actions/Slots.js) looks the anchor
 * up by `id`, calls `oParent[method_destroy]( )` and then
 * `oParent[method_insert]( oView )`, each in its own try/catch: every miss is
 * a line in the browser log and a nested view that is not there. What those
 * two strings may be is decided by the anchor's aggregations, which is why
 * the rules over them (nest-view-target, nest-view-without-destroy) share
 * this reader. Internal: not in the package's exports map.
 */
import { clientCalls, namedArgMarks, parenRegion } from './abap.mjs';
import { chain, isA } from './ui5-meta.mjs';

/** The control a nested view arrives as: its root is always an XMLView. */
export const NESTED_ROOT = 'sap.ui.core.mvc.XMLView';

const LITERAL = /^([`'])([^`']*)\1$/;

/** Every nested display of the class: the method, where it is, and its
 *  literal arguments as { text, start, end } - the span INSIDE the quotes.
 *  An argument that is no plain literal is in `given` only. */
export function* nestedDisplays({ src, code }) {
  for (const m of clientCalls(code, (method) => method === 'nest_view_display' || method === 'nest2_view_display')) {
    const open = m.index + m[0].length - 1;
    const { body } = parenRegion(src, open);
    if (body === undefined) continue;
    const args = {};
    const given = new Set();
    for (const a of namedArgMarks(body)) {
      given.add(a.name);
      const lit = a.value.match(LITERAL);
      if (lit) args[a.name] = { text: lit[2], start: open + 1 + a.vstart + 1, end: open + 1 + a.vstart + 1 + lit[2].length };
    }
    yield { method: m[1].toLowerCase(), offset: m.index, args, given };
  }
}

/* ManagedObjectMetadata.js, guessSingularName( ): the `add…` of an
 * aggregation UI5 derives from its plural name. */
const PLURAL = /(children|ies|ves|oes|ses|ches|shes|xes|s)$/i;
const SINGULAR = { children: -3, ies: 'y', ves: 'f', oes: -2, ses: -2, ches: -2, shes: -2, xes: -2, s: -1 };
const singular = (name) => name.replace(PLURAL, (end) => {
  const by = SINGULAR[end.toLowerCase()];
  return typeof by === 'string' ? by : end.slice(0, by);
});
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/* Methods a class writes by hand under a name its metadata does not explain.
 * Read off the prototypes of the 926 OpenUI5 1.154 classes of the snapshot
 * that load: these are all the controls where the verdict of
 * mutatorVerdict( ) and the prototype disagree and the anchor could be one. */
const HAND_WRITTEN = [
  ['sap.m.SplitContainer', 'addPage'],
  ['sap.m.Select', 'addContent'],
  ['sap.m.ComboBoxBase', 'addContent'],
  ['sap.ui.core.HTML', 'setContent'],
  ['sap.ui.layout.ResponsiveSplitterPage', 'setContent'],
  ['sap.m.MultiInput', 'setTokens'],
];

/** The public aggregations of a control, inherited ones included, each with
 *  the mutators UI5 generates for it, keyed by the verb in lower case. */
function mutators(data, control) {
  const out = [];
  for (const [, meta] of chain(data, control)) {
    for (const [name, decl] of Object.entries(meta.aggregations ?? {})) {
      if (name.startsWith('_') || out.some((a) => a.name === name)) continue;
      const many = decl.multiple !== false;
      const one = cap(many ? singular(name) : name);
      out.push({
        name, decl,
        by: many
          ? { add: `add${one}`, insert: `insert${one}`, removeall: `removeAll${cap(name)}`, destroy: `destroy${cap(name)}` }
          : { set: `set${one}`, destroy: `destroy${one}` },
      });
    }
  }
  return out;
}

/** The aggregation an exactly spelled mutator of the control works on. */
export const aggregationOfMutator = (data, control, method) => mutators(data, control)
  .find((a) => Object.values(a.by).includes(method)) ?? null;

/** The aggregation takes a view: its type is a class an XMLView is one of.
 *  null for an interface type - the snapshot does not say who implements it. */
export function takesView(data, decl) {
  if (!decl.type || !data[decl.type]) return null;
  return isA(data, NESTED_ROOT, decl.type);
}

/** A method name judged against the control: null when it exists or cannot be
 *  judged, else { suggestion }, the mutator meant - null where none is clear.
 *
 *  Only a name with a known reading is judged: one of the control's own
 *  aggregations in the wrong number or letter case (`addItems`), or the three
 *  names the ABAP Doc of the parameter mentions (content, item, page) on a
 *  control that has no such aggregation (`addContent` on a VBox). Anything
 *  else may be a method the snapshot does not carry. */
export function mutatorVerdict(data, control, method) {
  const m = method.match(/^(removeAll|add|insert|set|destroy)(\w+)$/i);
  if (!m) return null;
  const aggs = mutators(data, control);
  if (aggs.some((a) => Object.values(a.by).includes(method))) return null;
  if (HAND_WRITTEN.some(([owner, name]) => name === method && isA(data, control, owner))) return null;
  const verb = m[1].toLowerCase();
  const word = m[2].toLowerCase();
  const pick = (agg) => agg.by[verb] ?? (/^(?:add|insert|set)$/.test(verb) ? agg.by.add ?? agg.by.set : agg.by.destroy);
  const meant = aggs.find((a) => [a.name.toLowerCase(), singular(a.name).toLowerCase()].includes(word));
  if (meant) return { suggestion: pick(meant) };
  if (!/^(?:contents?|items?|pages?)$/.test(word)) return null;
  const name = [...chain(data, control)].map(([, meta]) => meta.defaultAggregation).find(Boolean);
  const host = aggs.find((a) => a.name === name && takesView(data, a.decl));
  return { suggestion: host ? pick(host) : null };
}
