import { defineRule } from '../rule.mjs';
import { eventScopes } from '../abap-helpers.mjs';
import { blankLiterals, namedArgMarks, parenRegion, scrub } from '../abap.mjs';
import { literalElements } from '../abap-source.mjs';
import { dialectOf } from '../builders.mjs';
import { memberOf } from '../ui5-meta.mjs';

/*
 * A boolean event parameter, sent as an event argument, compared in the
 * handler with the TEXT `true` or `false`:
 *
 *   )->a( n = `toggle` v = client->_event( val = `TOGGLE` t_arg = VALUE #( ( `${$parameters>/collapsed}` ) ) ) )
 *   …
 *   WHEN `TOGGLE`.
 *     IF client->get_event_arg( 1 ) = `true`.     " never
 *
 * The browser sends the parameter as a JSON boolean, and the framework hands
 * a boolean argument to the app as an ABAP flag: `X` or empty
 * (z2ui5_cl_ui5_handler=>request_parse_event_args( ), `node_type-boolean`).
 * So `= \`true\`` is never true and `= \`false\`` never either - the branch
 * is dead, whatever the user does. An error, as event-arg-out-of-range is:
 * the read is certainly not the value the author meant.
 *
 * Judged only where every link is in this source: the event attribute of a
 * control whose metadata (data/properties.json, the custom controls of
 * lib/cc-controls.mjs) types the parameter `boolean`; the argument at index
 * N is exactly `${$parameters>/p}` (a literal row of `t_arg`, or `arg`,
 * which the client appends behind the rows); the event name is a literal;
 * and the comparison stands in that event's handler branch (eventScopes( ),
 * the same scopes event-arg-out-of-range reads) with a literal index (none
 * is 1). A string-typed parameter, an expression around the parameter
 * (`${$parameters>/collapsed} ? 'a' : 'b'` - a string token, the portable
 * idiom), `$source>` values and a comparison with abap_true / 'X' are left
 * alone.
 *
 * The fix is the literal, replaced by `abap_true` / `abap_false`: the flag
 * is `X` or initial, and a string compared with abap_false (' ') is equal
 * exactly when it is empty, so both read what the author meant.
 */

/* What the source says about its handlers, read once per source - the node
 * walk asks once per event-parameter it meets. */
let memo = { source: null, facts: null };
function handlerFacts(source) {
  if (memo.source === source) return memo.facts;
  const src = scrub(source);
  const code = blankLiterals(src);
  const scopes = eventScopes(src);
  const scopeAt = (at) => {
    let scope = null;
    for (const s of scopes) { if (s.at < at) scope = s; else break; }
    return scope?.event ?? null;
  };
  const read = String.raw`get_event_arg\s*\(\s*(?:v\s*=\s*)?(\d+)?\s*\)`;
  const op = String.raw`\s*(?:=|<>|\bEQ\b|\bNE\b)\s*`;
  const lit = String.raw`([\x60'|])(true|false)\2`;
  const comparisons = [];
  // the read on the left, the literal on the right - and the other way round
  for (const m of src.matchAll(new RegExp(`${read}${op}${lit}`, 'gi'))) {
    if (code[m.index] !== src[m.index]) continue;
    const litStart = m.index + m[0].length - m[3].length - 2;
    comparisons.push({ index: Number(m[1] ?? 1), event: scopeAt(m.index), word: m[3].toLowerCase(), start: litStart, end: m.index + m[0].length });
  }
  for (const m of src.matchAll(new RegExp(`([\\x60'|])(true|false)\\1${op}(?:[\\w>-]*->\\s*)?${read}`, 'gi'))) {
    const call = m.index + m[0].search(/get_event_arg/i);
    if (code[call] !== src[call]) continue;
    comparisons.push({ index: Number(m[3] ?? 1), event: scopeAt(m.index), word: m[2].toLowerCase(), start: m.index, end: m.index + m[2].length + 2 });
  }
  memo = { source, facts: { src, comparisons } };
  return memo.facts;
}

/* The arguments the `_event( )` in the `v =` of the attribute call at
 * `offset` sends: { event, args: [text|null, …] } - or null when the
 * attribute holds no _event( ) with a literal event name. */
function eventCallAt(src, offset) {
  const d = dialectOf(src);
  const head = src.slice(offset, offset + 40).match(new RegExp(`^->\\s*(?:${d.att})\\s*\\(`, 'i'));
  if (!head) return null;
  const open = offset + head[0].length - 1;
  const { body } = parenRegion(src, open);
  const v = namedArgMarks(body).find((a) => a.name === 'v');
  if (!v) return null;
  const ev = /\b_event\s*\(/i.exec(body.slice(v.vstart));
  if (!ev) return null;
  const evOpen = v.vstart + ev.index + ev[0].length - 1;
  const { body: evBody } = parenRegion(body, evOpen);
  const name = evBody.match(/^\s*(?:val\s*=\s*)?[`'|]([A-Z0-9_]+)[`'|]/i);
  if (!name) return null;
  const marks = namedArgMarks(evBody);
  const args = [];
  const tArg = marks.find((a) => a.name === 't_arg');
  if (tArg) {
    const tm = evBody.slice(tArg.vstart).match(/^VALUE\s+(?:(?:#|\w+)\s*)?\(/i);
    if (!tm) return null; // a table built elsewhere: the indexes are unknown
    const { body: rows } = parenRegion(evBody, tArg.vstart + tm[0].length - 1);
    for (const row of literalElements(rows, 0)) args.push(row.value);
  }
  const arg = marks.find((a) => a.name === 'arg');
  if (arg) {
    const lit = evBody.slice(arg.vstart).match(/^(?:([`'])([^`']*)\1|\|([^|]*)\|)/);
    args.push(lit ? (lit[2] ?? lit[3]) : null);
  }
  return { event: name[1].toUpperCase(), args };
}

const unescape = (text) => String(text ?? '').replace(/\\([{}])/g, '$1').trim();

function check({ data, full, p, source, report }) {
  if (!source || !Number.isInteger(p.offset)) return;
  const decl = memberOf(data, full, p.member, ['events'])?.decl;
  if (decl?.params?.[p.name]?.type !== 'boolean') return;
  const { src, comparisons } = handlerFacts(String(source));
  if (!comparisons.length) return;
  const call = eventCallAt(src, p.offset);
  if (!call) return;
  const wanted = `\${$parameters>/${p.name}}`;
  call.args.forEach((text, i) => {
    if (text === null || unescape(text) !== wanted) return;
    for (const c of comparisons) {
      if (c.event !== call.event || c.index !== i + 1) continue;
      report({
        control: full,
        value: call.event,
        member: p.name,
        event: p.member,
        index: c.index,
        word: c.word,
        offset: c.start,
        fixes: [{ start: c.start, end: c.end, text: c.word === 'true' ? 'abap_true' : 'abap_false' }],
      });
    }
  });
}

export default defineRule({
  id: 'event-arg-boolean-as-text',
  severity: 'error',
  category: 'frontend-wires',
  scope: 'node',
  fixable: true,
  message: (f) => `get_event_arg( ${f.index} ) of ${f.value} is the boolean parameter ${f.member} of the ${f.control} event ${f.event}, which arrives as an ABAP flag (X or empty) — compared with the text \`${f.word}\` it never matches; compare with abap_${f.word}`,
  check,
});
