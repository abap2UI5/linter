import { blankLiterals, parenRegion } from '../abap.mjs';
import { backendEventCalls } from '../abap-helpers.mjs';
import { literalElements } from '../abap-source.mjs';
import { argumentCloses, readEventArgument, withoutStrings } from '../binding-syntax.mjs';
import { defineRule, short } from '../rule.mjs';

/* What an expression of a PROPERTY may name and an event handler may not:
 * ExpressionParser takes its own globals only when it is handed none, and
 * EventHandlerResolver always hands it the two it has, `$event` and
 * `$controller` (with what `core:require` adds). The rest are the names of
 * the browser a handler in JavaScript would use. A closed list on purpose:
 * any other bare name may be an alias of a `core:require` this source does
 * not show. */
const UNAVAILABLE = new Set([
  'Array', 'Boolean', 'Date', 'JSON', 'Math', 'Number', 'Object', 'RegExp', 'String',
  'encodeURIComponent', 'isFinite', 'isNaN', 'odata', 'parseFloat', 'parseInt',
  'window', 'document', 'location', 'navigator', 'localStorage', 'sessionStorage', 'console', 'alert',
  'this', 'new', 'sap', 'jQuery', 'oEvent', 'z2ui5',
]);
const KNOWN = ['$event', '$controller'];

/* one literal, or several joined with && - a template only without an
 * embedded expression: what that contributes is not in the source */
const LITERAL = /`(?:[^`]|``)*`|'(?:[^']|'')*'|\|(?:[^|\\{}]|\\[^])*\|/y;
function literalAt(src, from) {
  let k = from;
  let text = '';
  let parts = 0;
  let plain = null;
  for (;;) {
    while (/\s/.test(src[k] ?? '')) k++;
    LITERAL.lastIndex = k;
    const m = LITERAL.exec(src);
    if (!m) return null;
    const q = m[0][0];
    const inner = m[0].slice(1, -1);
    // text[i] is src[plain + i], where the literal is written as it is sent
    plain = ++parts === 1 && q !== '|' && !inner.includes(q) ? k + 1 : null;
    text += q === '|' ? inner.replace(/\\n/g, '\n').replace(/\\([^])/g, '$1') : inner.replaceAll(q + q, q);
    k += m[0].length;
    const join = /^\s*&&/.exec(src.slice(k, k + 200));
    if (!join) return { text, end: k, plain };
    k += join[0].length;
  }
}

/* `$source>/value` without its `${ }`: `>` is "greater than" there */
const BARE_PATH = /(?<!\{\s*)(?<![\w$.])\$(event|source|parameters)>\/?[A-Za-z_]\w*(?:\/\w+)*/;

/** What is wrong with one argument, or null. `src` decides about an alias. */
function judge(text, src) {
  if (!argumentCloses(text)) return { kind: 'text' };
  // event-arg-js-callback has this one
  if (/\bfunction\s*\(|=>/.test(text)) return null;
  const path = BARE_PATH.exec(withoutStrings(text));
  const { error, names } = readEventArgument(text);
  if (path) {
    const edit = path[1] !== 'event' ? `\${${path[0]}}` : path[0] === '$event>sId' ? '$event.getId()' : null;
    return { kind: error ? 'path-lost' : 'path-empty', reason: path[0], at: path.index, length: path[0].length, edit };
  }
  if (error) return { kind: 'syntax', reason: error.reason };
  const aliased = (name) => /:require\b/i.test(src) && new RegExp(`(?<![\\w$])${name.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}['"]?\\s*:`).test(src);
  const bad = names.filter(({ name }) => (name.startsWith('$') ? !KNOWN.includes(name) : UNAVAILABLE.has(name)) && !aliased(name));
  const hit = bad.find((n) => n.read) ?? bad[0];
  if (!hit) return null;
  const edit = KNOWN.find((k) => k === hit.name.toLowerCase())
    ?? (hit.read ? { $source: '$event.getSource()', $parameters: '$event.getParameters()' }[hit.name] : null);
  return { kind: hit.read ? 'name-lost' : 'name-empty', reason: hit.name, at: hit.at, length: hit.name.length, edit };
}

/** The view wires of a frontend action: `v = client->follow_up_action( … )`
 *  is a handler expression as `_event( )` is. Queued as a statement the same
 *  call travels as JSON, where nothing of this is parsed. */
function* frontendWires(src, code) {
  for (const m of code.matchAll(/=\s*client->(?:follow_up_action|_event_client)\s*\(/gi)) {
    const open = m.index + m[0].length - 1;
    // BIND_ELEMENT strips `$` and braces off its path itself
    if (!/\bbind_element\b/i.test(parenRegion(src, open).body)) yield open;
  }
}

function check({ src, report }) {
  const code = blankLiterals(src);
  const one = (from, { action, raw = false } = {}) => {
    const lit = literalAt(src, from);
    // what follows the literal belongs to the value: not a literal
    if (!lit || !/^\s*(?:\)|\w+\s*=)/.test(src.slice(lit.end, lit.end + 200))) return;
    if (!raw && !lit.text.startsWith('$')) return;
    const found = judge(lit.text, src);
    if (!found) return;
    const { kind, reason, at, length, edit } = found;
    let fixes;
    if (edit && lit.plain != null) {
      // only where that was all: a fix that leaves the argument broken is none
      const fixed = lit.text.slice(0, at) + edit + lit.text.slice(at + length);
      if (!judge(fixed, src)) fixes = [{ start: lit.plain + at, end: lit.plain + at + length, text: edit }];
    }
    report({
      value: short(lit.text, 60), why: kind, ...(reason ? { reason } : {}), ...(action ? { action: true } : {}),
      offset: from + /^\s*/.exec(src.slice(from, from + 200))[0].length, ...(fixes ? { fixes } : {}),
    });
  };
  const args = (open, action) => {
    const region = code.slice(open + 1, parenRegion(src, open).end);
    /* check_arg_literal quotes every argument - and a structure the source
     * does not spell may set it */
    if (/\bcheck_arg_literal\b|\bs_ctrl\s*=(?!\s*VALUE\b)|\bBASE\b/i.test(region)) return;
    const table = /\bt_arg\s*=\s*VALUE\s+(?:#|\w+)\s*\(/i.exec(region);
    if (table) {
      const at = open + 1 + table.index + table[0].length - 1;
      for (const el of literalElements(parenRegion(src, at).body, at + 1)) one(el.offset + 1, { action });
    }
    const arg = /\barg\s*=/i.exec(region);
    if (arg) one(open + 1 + arg.index + arg[0].length, { action });
    const veto = /\bprevent_default_expr\s*=/i.exec(region);
    if (veto) one(open + 1 + veto.index + veto[0].length, { raw: true });
  };
  for (const { evOpen } of backendEventCalls(src).calls) args(evOpen, false);
  for (const open of frontendWires(src, code)) args(open, true);
}

const AVAILABLE = 'an event argument knows only $event, $controller and ${…}';
export default defineRule({
  id: 'event-arg-invalid-expression',
  severity: 'error',
  category: 'frontend-wires',
  scope: 'app',
  fixable: true,
  message: (f) => {
    const lost = f.action ? 'the action never runs' : 'the event never reaches the app';
    const why = {
      syntax: `UI5 cannot parse it (${f.reason}) — the handler throws when it fires and ${lost}`,
      'path-lost': `${f.reason} is a path only inside \${ } — outside it UI5 cannot parse the handler and ${lost}`,
      'path-empty': `${f.reason} is a comparison ("greater than"), not a path — the argument is false and arrives empty`,
      'name-lost': `${AVAILABLE}, not ${f.reason} — reading from it fails, UI5 only logs a warning and ${lost}`,
      'name-empty': `${AVAILABLE}, not ${f.reason} — it is undefined and arrives empty`,
      text: 'its braces or quotes do not close — it is sent as this very text, not as a value',
    }[f.why];
    return `event argument ${f.value}: ${why}`;
  },
  check,
});
