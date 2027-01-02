import { defineRule } from '../rule.mjs';
import { bindingInfoObject } from '../binding-syntax.mjs';
import { isA } from '../ui5-meta.mjs';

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

// a field of the row: not an absolute path, not another model's, not a computed one
const isRowField = (p) => /^[\w/]+$/.test(p) && !p.startsWith('/');

/* `row` is the row this very aggregation binding hands to its template, and
 * only one whose shape the class declares (templateRow in properties.mjs);
 * `judgePath` and `pathFinding` are the walk's, as for unknown-binding-path. */
function checkBindingInfo({ attr, full, judgePath, node, offset, pathFinding, row, rowPath, value, report }) {
  if (!row || node.guessedAttrs?.has(attr)) return;
  const info = bindingInfoObject(value);
  if (!info) return;
  for (const [part, p] of pathsOf(info)) {
    if (!isRowField(p)) continue;
    const problem = judgePath(row, p);
    if (!problem?.segment) continue;
    report({ control: full, member: attr, value: p, part, context: rowPath, ...pathFinding(problem), offset });
  }
}

/* The same path written as a plain property: `sortProperty` and
 * `filterProperty` of a sap.ui.table column name a field of the row, and the
 * table makes its Sorter and Filter from them when the user sorts. Called per
 * attribute with the walk's owner, which carries the row of the table around
 * the column - only a row whose shape the class declares. A table that wires
 * its `sort` (or `filter`) event is not judged: there the name may be one the
 * backend understands, handed over by the event. */
const COLUMN_FIELDS = new Map([['sortProperty', 'sort'], ['filterProperty', 'filter']]);

function checkColumn({ attr, data, full, judgePath, node, offset, ownerControl, pathFinding, value, report }) {
  if (!isA(data, full, 'sap.ui.table.Column') || node.guessedAttrs?.has(attr) || !isRowField(String(value))) return;
  const event = COLUMN_FIELDS.get(attr);
  const rows = ownerControl?.tableRows;
  const table = ownerControl?.node;
  // the rows of THIS table, not those of one whose row template it sits in
  if (!rows?.row || ownerControl.aggRows?.rows !== rows) return;
  if (table?.attrs.some(([a]) => a === event) || table?.unresolvedAttrs?.has(event)) return;
  const problem = judgePath(rows.row, value);
  if (!problem?.segment) return;
  report({ control: full, member: attr, value, part: event === 'sort' ? 'sorter' : 'filter', context: rows.path, tableColumn: true, ...pathFinding(problem), offset });
}

const check = (ctx) => (COLUMN_FIELDS.has(ctx.attr) ? checkColumn(ctx) : checkBindingInfo(ctx));

const EFFECT = {
  sorter: (f) => (f.tableColumn ? 'sorting by this column changes nothing' : 'nothing is sorted or grouped'),
  filter: (f) => (f.tableColumn ? 'filtering by this column leaves no row, whatever the user enters' : 'this filter lets no row through, whatever its operator'),
};

export default defineRule({
  id: 'unknown-sorter-or-filter-path',
  severity: 'warning',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} ${f.member}${f.tableColumn ? '' : `: the ${f.part}`} reads {${f.value}}, and the rows of {${f.context}} have no such field — ${(EFFECT[f.part] ?? EFFECT.filter)(f)}; no error, no log${f.suggestion ? ` — did you mean ${f.suggestion}?` : ''}`,
  check,
});
