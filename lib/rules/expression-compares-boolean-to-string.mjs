import { defineRule } from '../rule.mjs';
import { modelValue } from '../binding-paths.mjs';

/* An expression binding that compares an attribute the model carries as a
 * boolean or a number with a string literal. abap2UI5 writes an abap_bool
 * (abap_boolean, xsdboolean, flag, xfeld - z2ui5_cl_ui5_util_context asks
 * the type by name) as a JSON boolean and a numeric type as a number, so
 * `${/MV_FLAG} === 'X'` - the ABAP habit of asking a flag for X - and
 * `${/MV_COUNT} === '0'` are false for every value: the view loads, the
 * control is simply never visible, enabled or styled.
 *
 * What the attribute carries is read off the typed mock model the class
 * derives (`bindings`, deriveModel in reconstruct-model.mjs), so the ABAP type
 * decides exactly as it decides for binding-type-mismatch: a char1 that is
 * no abap_bool is '' there, a type this source does not show is no scalar.
 * A boolean under any of ===, !==, == and != (always the same result); a
 * number under === and !== only (`0 == '0'` is true in JavaScript). Read
 * are `${/PATH}`, `${path: '/PATH'}` and a path relative to the row a
 * template is bound against; a named model (`device>`), a formatter or any
 * other key in between, and a part the model does not hold are not judged. */
const OPERAND = /\$\{([^{}]*)\}/g;
const PLAIN = /^\s*(\/?\w+(?:\/\w+)*)\s*$/;
const INFO = /^\s*['"]?path['"]?\s*:\s*(['"])(\/?\w+(?:\/\w+)*)\1\s*$/;
const AFTER = /^\s*(===|!==|==|!=)\s*(['"])([^'"]*)\2/;
const BEFORE = /(['"])([^'"]*)\1\s*(===|!==|==|!=)\s*$/;

function check({ attr, bindings, ctx, full, offset, value, report }) {
  const v = String(value).trim();
  if (!/^\{:?=/.test(v) || !bindings) return;
  const seen = new Set();
  for (const m of v.matchAll(OPERAND)) {
    const path = PLAIN.exec(m[1])?.[1] ?? INFO.exec(m[1])?.[2];
    if (!path) continue;
    const after = AFTER.exec(v.slice(m.index + m[0].length));
    const before = BEFORE.exec(v.slice(0, m.index));
    const cmp = after ? { op: after[1], literal: after[3] } : before ? { op: before[3], literal: before[2] } : null;
    if (!cmp) continue;
    const cur = path.startsWith('/') ? modelValue(bindings, path) : ctx?.row ? modelValue(ctx.row, `/${path}`) : undefined;
    const kind = typeof cur === 'boolean' ? 'boolean'
      : typeof cur === 'number' && (cmp.op === '===' || cmp.op === '!==') ? 'number' : null;
    if (!kind || seen.has(path)) continue;
    seen.add(path);
    report({ control: full, member: attr, value: path, kind, op: cmp.op, literal: cmp.literal, offset });
  }
}

export default defineRule({
  id: 'expression-compares-boolean-to-string',
  severity: 'warning',
  category: 'data',
  scope: 'node',
  message: (f) => (f.kind === 'boolean'
    ? `${f.control} ${f.member}: \${${f.value}} ${f.op} '${f.literal}' compares a boolean with a string - abap2UI5 sends an abap_bool as true/false, so this is always ${String(f.op ?? '').startsWith('!') ? 'true' : 'false'}; write \${${f.value}} === true, or the path alone`
    : `${f.control} ${f.member}: \${${f.value}} ${f.op} '${f.literal}' compares a number with a string - abap2UI5 sends a numeric attribute as a number, so this is always ${String(f.op ?? '').startsWith('!') ? 'true' : 'false'}; compare with a number (\${${f.value}} ${f.op} ${Number.isNaN(Number(f.literal)) || !f.literal ? 0 : Number(f.literal)})`),
  check,
});
