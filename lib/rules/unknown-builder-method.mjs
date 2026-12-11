import { defineRule } from '../rule.mjs';
import { splitStatements } from '../abap.mjs';
import { BUILDERS, isBuilderMethod } from '../builders.mjs';

/* Read the top-level `->name(` and `=>name(` calls of one statement: the ones
 * at parenthesis depth 0, so a `client->_bind( … )` written as an argument is
 * not the chain's. A `)` that closes nothing ends the reading: it is one `)`
 * too many (chain-unbalanced-parens), the statement reader no longer splits
 * at the chain's own `.`, and what follows is the statements behind the
 * chain - `client->view_display( … )`, `client->check_on_event( … )` - read
 * as calls of the builder, three errors about correct code behind the one
 * real warning. */
function topLevelCalls(text) {
  const out = [];
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') { if (depth === 0) break; depth--; }
    else if (depth === 0 && (c === '-' || c === '=') && text[i + 1] === '>') {
      const m = /^\s*(\w+)\s*\(/.exec(text.slice(i + 2));
      if (m) out.push({ name: m[1], at: i + 2 + m[0].indexOf(m[1]), static: c === '=' });
    }
  }
  return out;
}

/* The statements of `code`, with a statement that holds a `)` closing
 * nothing cut back to the chain it belongs to: splitStatements( ) counts the
 * stray `)` to depth -1 and so no longer splits at the chain's own `.`, and
 * the statement runs on through the method behind it - through ENDMETHOD and
 * the next METHOD too. The chain ends at the first `.` after the stray paren
 * (chain-unbalanced-parens reports it); what follows is read as statements
 * again, so a second, balanced chain further down is judged as before. */
function statementsOf(code) {
  const out = [];
  const work = [...splitStatements(code)].reverse();
  while (work.length) {
    const st = work.pop();
    let depth = 0;
    let stray = -1;
    for (let i = 0; i < st.text.length && stray < 0; i++) {
      if (st.text[i] === '(') depth++;
      else if (st.text[i] === ')' && --depth < 0) stray = i;
    }
    const end = stray < 0 ? -1 : st.text.indexOf('.', stray);
    if (end < 0) { out.push(st); continue; }
    out.push({ text: st.text.slice(0, end), offset: st.offset });
    const restAt = st.offset + end + 1;
    const rest = [...splitStatements(code.slice(restAt, st.offset + st.text.length))]
      .map((r) => ({ text: r.text, offset: restAt + r.offset }));
    work.push(...rest.reverse());
  }
  return out;
}

function check({ code, report }) {
  /* A method the builder does not have. The frozen `z2ui5_cl_xml_view` has
   * one method per control (`->page( )`, `->input( )`, `->button( )`), and a
   * class that names the CURRENT builder but calls it that way does not
   * activate - and reconstructs no view, so until this rule it was "no view
   * built" and nothing else. Found by the eval pack (experimental/evals): a
   * model answering from memory wrote `z2ui5_cl_ui5_view_builder=>page( … )`
   * and `->input( … )` in every one of its twelve answers. Judged on a
   * statement that starts from the builder class or from a handle declared
   * with its type or captured from it; the calls read are the chain's own,
   * at depth 0. Read from `code`, literals blanked. */
  const classes = BUILDERS.map((b) => b.class).join('|');
  /* Handles per METHOD: a name is a builder handle in the method that
   * declares or captures it, and in every method when the DEFINITION part
   * types it (an attribute, a parameter). `lo_popup` is a builder in one
   * method of abap2UI5-addons/popups' range popup and a popup class in the
   * next. */
  const typed = new RegExp(`\\b(\\w+)\\s+TYPE\\s+REF\\s+TO\\s+(?:${classes})\\b`, 'gi');
  const impl = code.search(/\bCLASS\s+\S+\s+IMPLEMENTATION\b/i);
  const classWide = new Set();
  for (const m of (impl < 0 ? '' : code.slice(0, impl)).matchAll(typed)) classWide.add(m[1].toLowerCase());
  let handles = new Set(classWide);
  for (const st of statementsOf(code)) {
    const text = st.text;
    const lead = text.search(/\S/);
    const s = text.slice(lead);
    if (/^METHOD\s/i.test(s)) { handles = new Set(classWide); continue; }
    if (impl >= 0 && st.offset > impl) for (const m of s.matchAll(typed)) handles.add(m[1].toLowerCase());
    // `DATA(v) = <class>=>…` / `v = <handle>->…` - the capture makes v a handle
    const cap = s.match(new RegExp(`^(?:(?:DATA|FINAL)\\(\\s*(\\w+)\\s*\\)|(?:me->)?(\\w+))\\s*=\\s*(?:me->)?(\\w+)\\s*(=>|->)`, 'i'));
    const head = s.match(new RegExp(`^(?:me->)?(\\w+)\\s*(=>|->)`, 'i'));
    let from = null;
    let rhsAt = 0;
    if (cap) {
      const src = cap[3].toLowerCase();
      if ((cap[4] === '=>' && new RegExp(`^(?:${classes})$`, 'i').test(src)) || (cap[4] === '->' && handles.has(src))) {
        from = src;
        rhsAt = s.indexOf(cap[3], cap[0].indexOf('=') + 1);
        handles.add((cap[1] || cap[2]).toLowerCase());
      }
    } else if (head) {
      const src = head[1].toLowerCase();
      if ((head[2] === '=>' && new RegExp(`^(?:${classes})$`, 'i').test(src)) || (head[2] === '->' && handles.has(src))) from = src;
    }
    if (!from) continue;
    const chain = s.slice(rhsAt);
    for (const call of topLevelCalls(chain)) {
      if (isBuilderMethod(call.name, { statics: call.static })) continue;
      report({ member: call.name, value: call.static ? 'static' : 'instance', dedupe: String(st.offset + lead + rhsAt + call.at), offset: st.offset + lead + rhsAt + call.at });
    }
  }
}

export default defineRule({
  id: 'unknown-builder-method',
  severity: 'error',
  category: 'structure',
  scope: 'app',
  message: (f) => `${f.member}( ) is no method of z2ui5_cl_ui5_view_builder - it has ${f.value === 'static' ? 'the static factory( ) and escape_literal( )' : 'ele( ), tag( ), a( ), end( ) and stringify( )'} (a per-control method is z2ui5_cl_xml_view's API), so the class does not activate: write the control as ele( \`${f.member.charAt(0).toUpperCase()}${f.member.slice(1)}\` ) / tag( … ) and its properties with a( n = … v = … )`,
  check,
});
