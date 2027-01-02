import { defineRule } from '../rule.mjs';
import { bindingInfoObject } from '../binding-syntax.mjs';

/* the `path` of every sorter and filter a binding info carries: one object or
 * a list of them, and for a filter the nested `filters` of a multi-filter */
function pathsOf(info) {
  const out = [];
  const take = (v, part, depth = 0) => {
    for (const x of Array.isArray(v) ? v : [v]) {
      if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
      if (typeof x.path === 'string') out.push([part, x.path]);
      if (part === 'filter' && depth < 5 && x.filters) take(x.filters, part, depth + 1);
    }
  };
  take(info.sorter, 'sorter');
  take(info.filters, 'filter');
  return out;
}

/* `row` is the row this very aggregation binding hands to its template, and
 * only one whose shape the class declares (templateRow in properties.mjs);
 * `judgePath` and `pathFinding` are the walk's, as for unknown-binding-path. */
function check({ attr, full, judgePath, node, offset, pathFinding, row, rowPath, value, report }) {
  if (!row || node.guessedAttrs?.has(attr)) return;
  const info = bindingInfoObject(value);
  if (!info) return;
  for (const [part, p] of pathsOf(info)) {
    // a field of the row: not an absolute path, not another model's, not a computed one
    if (!/^[\w/]+$/.test(p) || p.startsWith('/')) continue;
    const problem = judgePath(row, p);
    if (!problem?.segment) continue;
    report({ control: full, member: attr, value: p, part, context: rowPath, ...pathFinding(problem), offset });
  }
}

export default defineRule({
  id: 'unknown-sorter-or-filter-path',
  severity: 'warning',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} ${f.member}: the ${f.part} reads {${f.value}}, and the rows of {${f.context}} have no such field — ${f.part === 'sorter' ? 'nothing is sorted or grouped' : 'this filter lets no row through, whatever its operator'}; no error, no log${f.suggestion ? ` — did you mean ${f.suggestion}?` : ''}`,
  check,
});
