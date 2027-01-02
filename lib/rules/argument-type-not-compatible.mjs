import { defineRule } from '../rule.mjs';
import { blankPragmas, clientCalls, namedArgMarks, parenRegion } from '../abap.mjs';
import { builderCalls } from '../builder-calls.mjs';
import { operandTypes } from '../operand-type.mjs';

/* What the parameters of the view builder and of `client` are typed with -
 * `src/02/z2ui5_cl_ui5_view_builder`, `src/02/z2ui5_if_client`. `''` names
 * the parameter a call without names fills. Parameters typed `any` or `data`
 * (message_box_display( text ), _bind( val )) take everything and are not
 * here. */
const ELEMENT = { '': 'n', n: 'string', ns: 'string' };
const BUILDER = {
  ele: ELEMENT,
  tag: ELEMENT,
  a: { n: 'string', v: 'string', t: 'string', b: 'abap_bool' },
  escape_literal: { '': 'val', val: 'string' },
};
const CLIENT = {
  _event: { '': 'val', val: 'clike', arg: 'clike' },
  check_on_event: { '': 'val', val: 'clike' },
  message_toast_display: { '': 'text', text: 'clike', duration: 'clike', onclose: 'clike' },
  message_box_display: { type: 'clike', title: 'clike', details: 'clike', onclose: 'clike', icon: 'clike', emphasizedaction: 'clike', initialfocus: 'clike' },
  follow_up_action: { '': 'val', val: 'string' },
  hash_set: { '': 'val', val: 'string' },
  hash_replace: { '': 'val', val: 'string' },
  nav_app_call: { tag: 'clike' },
  nav_app_leave: { event: 'clike' },
  popover_display: { by_id: 'clike' },
  timer_set: { event: 'clike', delay_ms: 'i' },
  get_event_arg: { '': 'v', v: 'i' },
};

const NUMBER = new Set(['i', 'int', 'p', 'f', 'decfloat']);
/* Which actual each formal refuses. A `c` for an abap_bool may be one
 * character long, and then it fits: not judged. A flag in `v` or `t` is
 * unconverted-abap-boolean's. */
const REFUSED = {
  string: (x) => x !== 'string' && x !== 'flag',
  clike: (x) => NUMBER.has(x),
  i: (x) => x !== 'i',
  abap_bool: (x) => x !== 'flag' && x !== 'c',
};
const WAY_OUT = {
  string: (v) => `pass |{ ${v} }|`,
  clike: (v) => `pass |{ ${v} }|`,
  i: (v) => `pass CONV i( ${v} )`,
  abap_bool: () => 'pass an abap_bool, or xsdbool( … )',
};
const short = (v = '') => (v.length > 60 ? `${v.slice(0, 57)}…` : v);

/* The view builder types its parameters `string`, `client` most of its own
 * `clike` - passed by reference, so ABAP converts nothing: a counter, a
 * NUMC, a date or a text symbol behind `v =` is "not compatible with the
 * type STRING of V" and the class does not activate. It reads like the
 * assignment that would convert, and outside a system only abaplint's
 * check_syntax objects. Judged for a data object whose
 * type this class declares; an expression has a type of its own. */
function check({ model, report }) {
  const { src, code } = model;
  const calls = [];
  for (const call of builderCalls(code)) {
    const formals = BUILDER[call.name.toLowerCase()];
    if (formals && !call.static) calls.push({ name: call.name, formals, open: code.indexOf('(', call.offset) });
  }
  for (const m of code.matchAll(/=>\s*(escape_literal)\s*\(/gi)) {
    calls.push({ name: m[1], formals: BUILDER.escape_literal, open: m.index + m[0].length - 1 });
  }
  for (const m of clientCalls(code, (name) => Object.hasOwn(CLIENT, name))) {
    calls.push({ name: m[1], formals: CLIENT[m[1].toLowerCase()], open: m.index + m[0].length - 1 });
  }
  if (!calls.length) return;
  const familyOf = operandTypes(model);
  for (const { name, formals, open } of calls) {
    const { body } = parenRegion(src, open);
    if (!body?.trim()) continue;
    let args = namedArgMarks(body);
    if (!args.length) {
      const value = blankPragmas(body).trim();
      args = formals[''] ? [{ name: formals[''], value, vstart: body.indexOf(value) }] : [];
    }
    for (const arg of args) {
      const formal = arg.name && formals[arg.name];
      if (!formal) continue;
      const offset = open + 1 + arg.vstart;
      const actual = familyOf(arg.value, offset);
      if (!actual || !REFUSED[formal](actual.family)) continue;
      const wrap = formal === 'string' || formal === 'clike';
      report({
        member: `${name.toLowerCase()}( ${arg.name} )`,
        value: arg.value,
        formal,
        actual: actual.textSymbol ? 'a text symbol, TYPE c' : actual.number ? 'a number, TYPE i' : `TYPE ${actual.family === 'int' ? 'an integer' : actual.family}`,
        offset,
        dedupe: String(offset),
        ...(wrap ? { fixes: [{ start: offset, end: offset + arg.value.length, text: `|{ ${arg.value} }|` }] } : {}),
      });
    }
  }
}

export default defineRule({
  id: 'argument-type-not-compatible',
  severity: 'error',
  category: 'structure',
  scope: 'class',
  fixable: true,
  message: (f) => `${short(f.value)} is ${f.actual}, but ${f.member} is typed ${f.formal} and takes it by reference, without a conversion — the class does not activate ("not compatible"); ${(WAY_OUT[f.formal] ?? WAY_OUT.string)(short(f.value))}`,
  check,
});
