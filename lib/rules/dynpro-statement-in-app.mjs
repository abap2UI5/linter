import { defineRule } from '../rule.mjs';
import { abapModel } from '../abap-model.mjs';
import { factsOf, inheritsApp } from '../guide-rules.mjs';

/* A dialog statement of classic ABAP in an app class - what a report moved
 * into an app carries along. An abap2UI5 app runs inside an HTTP request
 * (ABAP keyword documentation, "Behavior of Messages" under ICF: as in RFC
 * processing): a MESSAGE of type I, S or W is ignored - the user sees
 * nothing -, one of type E, A or X ends the request with a database
 * rollback; WRITE has no list, CALL SCREEN and the POPUP_* / REUSE_ALV_* /
 * F4IF_* function modules and cl_gui_* have no GUI. All of it is valid ABAP
 * and activates, so abaplint says nothing.
 *
 * Read on the statements of every method of the app class itself (the
 * methods main( ) calls are among them), from the shared model, so it also
 * runs for an app on the frozen builder. Not judged: `MESSAGE … INTO` (it
 * builds a text), `MESSAGE … RAISING` (classic exceptions, no app code), a
 * name `message` or `write` used as a variable, component or method (the
 * statement's second token is an operator then), `WRITE … TO` (formats into
 * a variable), `RAISE EXCEPTION … MESSAGE`, and - out of a first cut -
 * `SUBMIT` and `CALL TRANSACTION`. */
const ASSIGNING = new Set(['=', '->', '=>', '?=', '+=', '-=', '*=', '/=', '&&=', '(', '-', '[']);
const LIST = new Set(['WRITE', 'ULINE', 'SKIP', 'NEW-LINE', 'NEW-PAGE']);
const GUI_FM = /^(?:POPUP_|REUSE_ALV_|F4IF_)\w*$/i;
const word = (t) => (t?.kind === 'word' ? t.upper : '');

/* What one statement is, or null: `{ value, kind }`. */
function dialogOf(s) {
  const t = s.tokens;
  const second = t[1];
  const isOp = second?.kind === 'op' && second.text !== ':' && ASSIGNING.has(second.text);
  const has = (w) => t.some((x) => x.kind === 'word' && x.upper === w);
  if (s.keyword === 'MESSAGE') {
    if (!second || isOp || has('INTO') || has('RAISING')) return null;
    const ti = t.findIndex((x) => x.kind === 'word' && x.upper === 'TYPE');
    const typed = ti > 0 && t[ti + 1]?.kind === 'literal' ? /^['`]\s*([a-z])\s*['`]$/i.exec(t[ti + 1].text)?.[1] : null;
    const short = second.kind === 'word' ? /^([aeiswx])\d{3}$/i.exec(second.text)?.[1] : null;
    const type = (typed ?? short ?? '').toUpperCase();
    return { value: type ? `MESSAGE ${type}` : 'MESSAGE', kind: /^[EAX]$/.test(type) ? 'error' : /^[ISW]$/.test(type) ? 'info' : 'message' };
  }
  if (LIST.has(s.keyword)) {
    if (isOp || (s.keyword === 'WRITE' && has('TO'))) return null;
    return { value: s.keyword, kind: 'list' };
  }
  if (s.keyword === 'CALL' && (word(t[1]) === 'SCREEN' || word(t[1]) === 'SELECTION-SCREEN')) return { value: `CALL ${word(t[1])}`, kind: 'screen' };
  if (s.keyword === 'SET' && (word(t[1]) === 'PF-STATUS' || word(t[1]) === 'TITLEBAR')) return { value: `SET ${word(t[1])}`, kind: 'screen' };
  if (s.keyword === 'LEAVE' && word(t[1]) === 'TO' && word(t[2]) === 'SCREEN') return { value: 'LEAVE TO SCREEN', kind: 'screen' };
  if (s.keyword === 'LEAVE' && word(t[1]) === 'SCREEN') return { value: 'LEAVE SCREEN', kind: 'screen' };
  if (s.keyword === 'CALL' && word(t[1]) === 'FUNCTION' && t[2]?.kind === 'literal') {
    const fm = t[2].text.slice(1, -1).trim().toUpperCase();
    if (GUI_FM.test(fm)) return { value: fm, kind: 'function' };
  }
  for (let i = 0; i + 1 < t.length; i++) {
    if (t[i].kind === 'word' && /^cl_gui_\w+$/i.test(t[i].text) && t[i + 1].text === '=>') return { value: t[i].text.toLowerCase(), kind: 'gui' };
  }
  return null;
}

function check({ source, classIndex, report }) {
  const model = abapModel(source);
  const facts = factsOf(model.src);
  if (!facts) return;
  if (!facts.app && inheritsApp(facts.superclass, classIndex) !== true) return;
  for (const method of model.methods) {
    if (method.class !== facts.name) continue;
    for (const s of method.statements) {
      const d = dialogOf(s);
      if (d) report({ value: d.value, kind: d.kind, dedupe: String(s.start), offset: s.start });
    }
  }
}

const INSTEAD = {
  info: 'is ignored there - the user sees nothing; show it with client->message_toast_display( ) or message_box_display( )',
  error: 'ends the request with a rollback instead of showing a text; use client->message_box_display( type = `error` ) or raise an exception',
  message: 'is ignored for types I, S and W and ends the request with a rollback for E, A and X; use client->message_toast_display( ) or message_box_display( )',
  list: 'has no list to write to there; build a view',
  screen: 'has no dynpro there; build a view, and reach another app with client->nav_app_call( )',
  function: 'needs the SAP GUI, which an HTTP request does not have; use a popup of the app, a table in the view, or a value help of its own',
  gui: 'needs the SAP GUI frontend, which an HTTP request does not have; client->follow_up_action( ) runs code in the browser',
};

export default defineRule({
  id: 'dynpro-statement-in-app',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => {
    const subject = f.kind === 'function' ? `CALL FUNCTION '${f.value}'`
      : /^MESSAGE \w$/.test(f.value) ? `a MESSAGE of type ${f.value.slice(-1)}`
        : f.value === 'MESSAGE' ? 'a MESSAGE' : f.value;
    return `${f.value} in an app class - an abap2UI5 app runs inside an HTTP request, and ${subject} ${INSTEAD[f.kind] ?? INSTEAD.message}`;
  },
  check,
});
