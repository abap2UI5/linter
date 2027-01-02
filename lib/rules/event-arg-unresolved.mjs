import { defineRule } from '../rule.mjs';
import { backendEventCalls } from '../abap-helpers.mjs';
import { argumentCloses, readEventArgument } from '../binding-syntax.mjs';

/* What an argument that opens with a bare brace does in the browser, or null
 * where it is fine. `start` is the source offset of its `{` in a plain
 * literal, null in a |…| template - there is no fix there: the braces are
 * escaped ABAP, not a UI5 expression. */
function judge(text, start) {
  // {0}, {1?a:b}: a template the client composes - the runtime quotes it
  if (/^\{\d+[?}]/.test(text)) return null;
  // ... and it quotes what does not close
  if (!argumentCloses(text)) return { why: 'text' };
  // `{ID: ${ID}, N: 1}` is an object, and the handler receives it
  if (!readEventArgument(text).error) return null;
  const wrapped = /^\{:?=\s*([^]*?)\s*\}$/.exec(text);
  const why = wrapped ? 'expression' : 'path';
  const fixed = wrapped ? wrapped[1] : `$${text}`;
  // a fix has to leave an argument the runtime writes raw and UI5 can parse
  if (start === null || !fixed.startsWith('$') || readEventArgument(fixed).error) return { why };
  return { why, fixes: [wrapped ? { start, end: start + text.length, text: fixed } : { start, end: start, text: '$' }] };
}

function check({ src, report }) {
  /* A t_arg value the app expects the CLIENT to resolve must be $-prefixed:
   * the runtime (z2ui5_cl_ui5_srv_event=>get_t_arg) writes `$...` and `{...}`
   * entries into the handler as they are, and UI5 parses the whole handler as
   * one expression when the event fires. A bare `{COL}` is an object literal
   * without its `:` there - a SyntaxError, and no event is sent at all. (It
   * was described as arriving empty until 2027-01; asked of UI5 1.154,
   * nothing arrives.) The one legitimate bare-brace text is a client-composed
   * template that STARTS with a {N} placeholder ({0}, {1?...}), which the
   * runtime quotes as a plain string. */
  // ONLY client->_event( ) - a BACKEND event, whose t_arg values travel back
  // and are read with get_event_arg( ). client->_event_client( ) and
  // follow_up_action( ) are FRONTEND actions: their t_arg is the argument list
  // of the action itself, and a brace object there is the documented way to
  // hand a parameter set to the frontend (cs_event-urlhelper takes
  // |\{ URL: '…', NEW_WINDOW: true \}|). Flagging those would be wrong.
  /* `m` matched one literal: [1] its quote and [2] its text, or [3] the text
   * of a |…| template; `at` is where the match begins in the source. */
  const one = (m, at) => {
    const isTemplate = m[3] !== undefined;
    const raw = isTemplate ? m[3] : m[2];
    const lit = raw.trim();
    // Only a `backtick` / 'quoted' literal hands its braces to the frontend
    // verbatim. A |…| STRING TEMPLATE is ABAP: |{ badgemin }| interpolates the
    // variable server-side and sends its value - perfectly correct, and not
    // this rule's business. A template only reaches the frontend with braces
    // when they are escaped (|\{COL\}|), which is the bad form again.
    if (!lit.startsWith(isTemplate ? '\\{' : '{')) return;
    // an object with an interpolated value: what it parses to is not here
    if (isTemplate && /(?<!\\)\{/.test(lit) && /^\\\{\s*['"]?\w+['"]?\s*:/.test(lit)) return;
    const text = isTemplate ? lit.replace(/\\/g, '') : lit;
    const found = judge(text, isTemplate ? null : at + m[0].indexOf(m[1]) + 1 + raw.indexOf('{'));
    if (found) report({ value: text.slice(0, 40), ...found, offset: at });
  };
  for (const { evOpen, evBody, argLit, body, argBase } of backendEventCalls(src).calls) {
    // the wire quotes every argument: a brace is text there, on purpose
    if (/\bcheck_arg_literal\b/i.test(evBody)) continue;
    /* The shorthand owes the same coverage: a bare `{COL}` loses the event
     * whichever spelling carried it. Run before the t_arg branch below, which
     * a call spelling its one argument as `arg` never enters. */
    if (argLit) one(argLit, evOpen + 1 + argLit.index);
    if (!body) continue;
    // body[i] is src[argBase + i]: the one base every offset and fix is
    // computed from. A finding used to take the t_arg TOKEN's position
    // plus an index into the VALUE body - two coordinate systems, ~16
    // columns apart, which put the finding on the previous line and out of
    // reach of a disable-next-line directive.
    for (const el of body.matchAll(/\(\s*(?:([`'])((?:(?!\1)[^])*)\1|\|([^|]*)\|)\s*\)/g)) one(el, argBase + el.index);
  }
}

const WHY = {
  path: 'is a bare-brace literal — UI5 reads it as an object, cannot parse it, and the event never reaches the app; write ${…} for a value the browser resolves',
  expression: 'is an expression binding — an argument is an expression already, UI5 cannot parse this one and the event never reaches the app; write it without the {= }',
  text: 'has a brace or a quote that does not close — it is sent as this very text, not as a value',
};

export default defineRule({
  id: 'event-arg-unresolved',
  severity: 'warning',
  category: 'frontend-wires',
  scope: 'app',
  fixable: true,
  message: (f) => `event argument ${f.value} ${WHY[f.why] ?? WHY.path}`,
  check,
});
