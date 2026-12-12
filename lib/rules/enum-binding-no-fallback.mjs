import { defineRule } from '../rule.mjs';
import { relativePath } from '../binding-paths.mjs';
import { DATA_NAME, assignedFrom, rowFieldWrites, rowLiteralFacts, templateBindingAt } from '../abap-helpers.mjs';
import { scrub } from '../abap.mjs';
import { enumTypeLabel, enumValuesOf } from '../ui5-meta.mjs';

/* `{ path: 'TYPE' }` and nothing else in the binding info - a formatter, a
 * type or a second key makes it something this rule does not judge */
const PATH_ONLY = /^\{\s*path\s*:\s*'([A-Za-z_]\w*(?:\/\w+)*)'\s*\}$/;
/* a variable the framework filled with a ROOT path (`/MT_ROWS/0`) addresses
 * no row of the template */
const ROOT_PATH = /_bind\w*\s*\(/i;
const COMPONENT_PATH = /^z2ui5_cl_ui5_view_builder\s*=>\s*component_path\s*\(\s*[\w>-]+\s*\)$/i;

/* the value a fallback names: the property's own default where the snapshot
 * has one that is a member, else the enum's neutral `Default` or `None`,
 * else its first value - only the message names it */
const fallbackOf = (decl, values) => [decl?.defaultValue, 'Default', 'None'].find((v) => values.includes(v)) ?? values[0];

/* whether a row of KNOWN shape (a structure the class declares) lacks the
 * path; an opaque or unknown row lacks nothing */
function missingIn(row, path) {
  let cur = row;
  for (const seg of path.split('/')) {
    if (!cur || typeof cur !== 'object' || Array.isArray(cur) || cur.__unknownShape) return false;
    if (!(seg in cur)) return Boolean(cur.__complete);
    cur = cur[seg];
  }
  return false;
}

/* Whether the rows of the bound table are built from literals the class
 * shows (`VALUE #( ( type = … ) )`, APPEND VALUE …): then
 * enum-field-unset-on-insert decides the empty field, an error where a row
 * leaves it out - and a row that sets it needs no fallback. This rule is for
 * the rows the source does not show (a SELECT, a dynamic table, a parameter):
 * those are where an initial cell comes from, and where a demo's seeded
 * table is not (samples-controls: 170 findings on seeded rows before this). */
let LITERAL_TABLES = { source: undefined, names: new Set(), omitInitial: false };
function literalTables(source) {
  if (LITERAL_TABLES.source !== source) {
    const facts = source ? rowLiteralFacts(scrub(source)) : null;
    const names = new Set();
    for (const t of facts?.tables ?? []) names.add(String(t.key ?? '').toUpperCase());
    for (const r of facts?.rows ?? []) names.add(String(r.table).toUpperCase());
    LITERAL_TABLES = { source, names, omitInitial: Boolean(facts?.omitInitial) };
  }
  return LITERAL_TABLES;
}
/* the bound table's name: the last segment of the row context's path */
const tableOf = (ctx) => String(ctx?.path ?? '').replace(/[{}]/g, '').split('/').filter(Boolean).pop();
const seededRows = (ctx, source) => {
  const last = tableOf(ctx);
  if (!last) return false;
  return literalTables(source).names.has(last.toUpperCase());
};

/* Why the rows of the bound table may hand the field "", or null when the
 * class shows they do not:
 *
 *   'filled'   a table the class seeds from literals and ALSO fills from
 *              outside - a SELECT, another object's or class's method - on
 *              top of the seed or after clearing it. A copy of one of its
 *              own tables or its own method's result is not that: the
 *              corpora copy literal seeds about all the time (`t_products =
 *              t_all` behind a filter reset, a row read, edited and written
 *              back), and every one of those reported a correct port
 *   'unknown'  nothing shows every row setting it (the rule's first case)
 *
 * A literal seed alone is enum-field-unset-on-insert's: a literal row
 * without the field is an error there - also one appended after a CLEAR -
 * so it is not a hint here as well. Clearing the table is no risk of its
 * own: samples-controls app 308 empties a table whose rows all carry
 * `type`, binds `type="{TYPE}"` with no fallback and survives the press
 * that empties it; what died there was `secondaryType`, a field most rows
 * leave out. */
function riskOf(ctx, source, path) {
  const fill = rowFieldWrites(source, tableOf(ctx), path);
  if (seededRows(ctx, source)) return fill?.foreign ? 'filled' : null;
  return fill?.set ? null : 'unknown';
}

function check({ attr, ctx, enums, full, member, node, offset, ownerControl, source, value, report }) {
  /* An enum-typed property (ButtonType, SwitchType, ValueState, ValueColor,
   * …) bound straight to a column of a bound table. The cell gets whatever
   * the ABAP row holds, and an initial field is "" (or 0, or false): no
   * member of the enum. A binding is not parsed - ManagedObject
   * validateProperty calls the enum's isValid( ) alone, which tests
   * membership in the values - so it throws, ManagedObjectBindingSupport
   * rethrows everything but a FormatException, and the whole view fails to
   * render (abap2UI5-addons/layout-management a6da435).
   *
   * Which enums accept "" is read off the snapshot, not listed: an enum is
   * spared when one of its VALUES is the empty string. None of the
   * snapshot's is (UI5 1.71 to today), so today every enum is judged - the
   * check is still the snapshot's, should one ever carry "".
   *
   * Only a ROW binding: a plain relative `{TYPE}` (or `{ path: 'TYPE' }`)
   * under a bound aggregation or a sap.ui.table row template. A root binding
   * is the app's own attribute, which the start-path rules
   * (enum-bound-to-initial-field) judge; an expression binding or a
   * formatter is the fallback this asks for; a literal is judged as a value. */
  if (member.set !== 'properties') return;
  const values = enumValuesOf(member.decl, enums);
  if (!values || values.includes('')) return;
  if (!ownerControl?.inBoundAgg && !ownerControl?.inTemplate) return;
  if (literalTables(source).omitInitial) return;
  if (!node.guessedAttrs?.has(attr)) {
    const v = String(value).trim();
    const path = relativePath(v) ?? v.match(PATH_ONLY)?.[1];
    /* A path that reaches no field resolves to undefined, and UI5 then keeps
     * the property's default - no throw, and unknown-binding-path's finding.
     * A lower-case letter is no ABAP component name (`{Text}`, a demo-kit
     * path ported verbatim); a row whose shape the class declares says
     * which fields it has. */
    if (!path || /[a-z]/.test(path) || missingIn(ctx?.row, path)) return;
    /* Every row the class writes sets the field - a literal, or a COND /
     * SWITCH whose every branch is one - and nothing it cannot see fills the
     * table (a SELECT, a method result, a parameter): then no row is
     * initial, and a finding is the false alarm people learn to step over (a
     * consumer app's board set its avatar colour on every card it appended
     * through a work area, and was told the view would fail).
     * rowFieldWrites( ), abap-helpers.mjs, says which writes it reads. */
    const risk = riskOf(ctx, source, path);
    if (!risk) return;
    report({ control: full, member: attr, value: path, memberType: enumTypeLabel(member.decl, enums), fallback: fallbackOf(member.decl, values), offset, ...(risk === 'unknown' ? {} : { risk }) });
    return;
  }
  if (seededRows(ctx, source)) return;
  /* The same binding built at run time - `|\{{ path }/TYPE\}|`, the
   * generic table builder's shape: the reconstructor cannot resolve it, so
   * it is read off the source at the attribute call. The embed is a
   * variable, a component or component_path( ) of one (the row-relative
   * column), and not a variable the class fills from _bind( ), whose path is
   * absolute. */
  const t = templateBindingAt(source, offset);
  if (!t || t.before.trim()) return;
  const after = t.after.trim();
  if (after && !/^\/[A-Za-z_]\w*(?:\/\w+)*$/.test(after)) return;
  const named = DATA_NAME.test(t.expr);
  if (!named && !COMPONENT_PATH.test(t.expr)) return;
  if (named && !/-/.test(t.expr) && assignedFrom(source, t.expr.replace(/^me->/i, ''), ROOT_PATH)) return;
  report({
    control: full, member: attr, value: `|\\{{ ${t.expr.replace(/\s+/g, ' ').toLowerCase()} }${after}\\}|`, dynamic: true, memberType: enumTypeLabel(member.decl, enums),
    fallback: fallbackOf(member.decl, values), offset,
  });
}

const RISK = {
  unknown: 'if a row leaves it initial, the cell ships ""',
  filled: 'the literal-seeded table is also filled from outside (a SELECT, another class), and a row left initial ships ""',
};

export default defineRule({
  id: 'enum-binding-no-fallback',
  /* a hint: whether a cell is ever initial is the data's, which the source
   * does not show - a demo fills every row, a SELECT may not
   * (samples-controls: 30 such bindings over rows the class fills itself) */
  severity: 'hint',
  category: 'bindings',
  scope: 'node',
  message: (f) => `${f.control} ${f.member} (${f.memberType}) binds the row field ${f.value} with no fallback — ${RISK[f.risk] ?? RISK.unknown}, which is ${/ or /.test(f.memberType) ? 'in neither enum' : `no ${f.memberType}`}: validateProperty throws and the whole view fails to render. Bind it with a fallback - {= \${${f.dynamic ? '…' : f.value}} || '${f.fallback}' } - or a formatter`,
  check,
});
