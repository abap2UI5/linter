import { defineRule } from '../rule.mjs';
import { aggregationPath } from '../binding-paths.mjs';

/* What the model holds at `path`, when it is CERTAINLY no table: 'value' for
 * a field declared as a single value, 'structure' for a structure whose
 * every field is one. null for everything else - a table, a path the model
 * does not have (unknown-binding-path's), and whatever the source does not
 * show: a '' in the shape is also what an undeclared variable and a type of
 * another class come out as, so the declaration has to SAY scalar (the
 * `__scalars` the reconstructor keeps beside the shape). */
function notATable(root, path) {
  const segs = path.split('/').filter(Boolean);
  if (!segs.length) return null;
  let parent = root;
  for (const seg of segs.slice(0, -1)) {
    parent = parent && typeof parent === 'object' && !Array.isArray(parent) ? parent[seg] : undefined;
  }
  if (!parent || typeof parent !== 'object' || Array.isArray(parent)) return null;
  const last = segs[segs.length - 1];
  const cur = parent[last];
  if (cur === undefined) return null;
  if (cur === null || typeof cur !== 'object') return parent.__scalars?.has(last) ? 'value' : null;
  if (Array.isArray(cur)) return null;
  /* A structure - but only a FLAT one that is known in full. A structure
   * with a table or a structure in it is what a tree binding takes as its
   * root and what a list binding reads as a map of rows; one with a field of
   * a type the source does not show may be either. */
  if (!cur.__complete || cur.__unknownShape || cur.__unknownFields?.size) return null;
  const fields = Object.keys(cur);
  return fields.length && fields.every((k) => cur.__scalars?.has(k)) ? 'structure' : null;
}

function check({ attr, bindings, ctx, full, jsonPaths, member, node, offset, value, report }) {
  if (member.set !== 'aggregations' || !bindings || node.guessedAttrs?.has(attr)) return;
  /* only an aggregation that takes MANY children is a list binding: a 0..1
   * one with a string alt type (`tooltip="{NAME}"`) is a property binding
   * in all but name */
  if (!member.decl?.multiple || member.decl.altTypes?.length) return;
  // the binding's own path; a named model is not the one the class fills
  const path = aggregationPath(value);
  if (!path || path.includes('>')) return;
  /* `_bind( val = rows_json json = abap_true )` splices the STRING into the
   * model as a JSON node: the string holds the array (samples-controls
   * demo 002 fills a List that way) */
  if (jsonPaths?.has(path)) return;
  // absolute: against the model; relative: against the row it sits in
  const root = path.startsWith('/') ? bindings : ctx?.row;
  const found = root ? notATable(root, path) : null;
  if (!found) return;
  report({ control: full, member: attr, value: path, found, offset });
}

export default defineRule({
  id: 'non-table-bound-to-aggregation',
  severity: 'error',
  category: 'data',
  scope: 'node',
  message: (f) => (f.found === 'structure'
    ? `${f.control} ${f.member} is an aggregation but {${f.value}} is a structure, not a table — UI5 makes one child per FIELD of it, each without data; bind the table`
    : `${f.control} ${f.member} is an aggregation but {${f.value}} is a single value, not a table — no child is created (for a string: one empty child per character); bind the table`),
  check,
});
