import { defineRule } from '../rule.mjs';
import { splitStatements, statementSpan } from '../abap.mjs';

/* The arms each write of a name in the method stands in, in one pass over
 * its statements (name -> writes): per write, one `[frame, arm]` per IF /
 * CASE open around it, outermost first - frame ids unique in the method,
 * the arm counted up at each ELSEIF / ELSE / WHEN. Two writes are exclusive
 * when they share a frame at different arms. */
function writeArms(method, code) {
  const byName = new Map();
  const frames = [];
  let seq = 0;
  for (const s of method.statements) {
    const k = s.keyword;
    if (k === 'IF') frames.push([++seq, 0, 'IF']);
    else if (k === 'CASE') frames.push([++seq, -1, 'CASE']);
    else if ((k === 'ELSEIF' || k === 'ELSE') && frames.at(-1)?.[2] === 'IF') frames.at(-1)[1]++;
    else if (k === 'WHEN' && frames.at(-1)?.[2] === 'CASE') frames.at(-1)[1]++;
    else if ((k === 'ENDIF' && frames.at(-1)?.[2] === 'IF') || (k === 'ENDCASE' && frames.at(-1)?.[2] === 'CASE')) frames.pop();
    else {
      const w = /^\s*(?:DATA\(\s*(\w+)\s*\)|(\w+))\s*=(?![=>])/i.exec(code.slice(s.start, Math.min(s.end, s.start + 200)));
      if (!w) continue;
      const name = (w[1] || w[2]).toLowerCase();
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push({ start: s.start, arms: frames.map(([id, arm]) => [id, arm]) });
    }
  }
  return byName;
}
const exclusive = (a, b) => a.arms.some(([id, arm]) => b.arms.some(([id2, arm2]) => id === id2 && arm !== arm2));

export default defineRule({
  id: 'client-handle-capture',
  severity: 'warning',
  category: 'bindings',
  scope: 'class',
  fixable: true,
  message: (f) => (f.arms
    ? `${f.member} = client->${f.value}( ) captured in ${f.arms} exclusive arms of an IF / CASE and written once below — the reconstructor resolves the call in place only, so the attribute written from ${f.member} is not judged; correct code it cannot read: writing the call at the control would mean one write per arm, with the control at hand in each`
    : `${f.member} = client->${f.value}( ) captured into a variable — the reconstructor resolves the call in place only, so the attribute written from ${f.member} is dropped from the reconstructed view and no rule judges it; write the call at the control`),
  check({ model, source, report }) {
    const { src, code: blankHygiene } = model;
    /* A client handle — the string `_bind( )`, `_bind_edit( )`, `_bind_path( )`,
     * `_event( )`, `_event_client( )` or `_event_nav_app_leave( )` returns —
     * captured into a variable instead of written
     * at the control. The runtime does not mind; this linter does: the
     * reconstructor resolves an attribute value that is a literal, a `&&`
     * chain of literals, or one of those calls IN PLACE, and a variable holding
     * one is a runtime value to it — the attribute is DROPPED from the
     * reconstructed view, so every property, binding and version rule is
     * blind to it, with no finding to say so. Judged on statements, not lines:
     * a `v = client->_bind( )` continuation line inside a builder call starts
     * a line too, and is exactly the inline form. */
    /* The fix inlines the call: where the captured name is read exactly once,
     * as the `v =` of an attribute call, that read becomes the call's own text
     * and the capturing statement goes (its whole line, when it has one to
     * itself). A name read twice, read anywhere but as an attribute value, or
     * a call spanning lines is reported without a fix. */
    const statements = splitStatements(src);
    /* Where each name stands, read once: a use of `name` is a run of name
     * characters (`[\w-]`) that IS the name, which is what
     * `(?<![\w-])name(?![\w-])` matched - searched per capture, that was a
     * scan of the class per statement, quadratic in a class of captures. */
    let runsByName = null;
    const usesOf = (name) => {
      if (!runsByName) {
        runsByName = new Map();
        for (const r of blankHygiene.matchAll(/[\w-]+/g)) {
          const key = r[0].toLowerCase();
          if (!runsByName.has(key)) runsByName.set(key, []);
          runsByName.get(key).push(r.index);
        }
      }
      return runsByName.get(name.toLowerCase()) ?? [];
    };
    const armsByMethod = new Map();
    const armsByPath = new Map();
    for (const st of statements) {
      const m = st.text.match(/^\s*(?:DATA\(\s*(\w+)\s*\)|(\w+))\s*=\s*(?:me->)?client->(_(?:bind(?:_edit|_path)?|event(?:_client|_nav_app_leave)?))\s*\(/i);
      if (!m) continue;
      const at = st.offset + st.text.search(/\S/);
      const name = m[1] || m[2];
      let fixes = null;
      {
        const stEnd = st.offset + st.text.length;
        // at most two uses outside the statement decide it: one is fixable, two are not
        const uses = [];
        for (const index of usesOf(name)) {
          if (index < st.offset || index >= stEnd) uses.push({ index });
          if (uses.length > 1) break;
        }
        const rhsAt = st.text.search(/(?:me->)?client->/i);
        const rhs = source.slice(st.offset + rhsAt, st.offset + st.text.trimEnd().length);
        if (uses.length === 1 && rhsAt !== -1 && !rhs.includes('\n')
            && /\bv\s*=\s*$/i.test(blankHygiene.slice(Math.max(0, uses[0].index - 20), uses[0].index))) {
          const decl = statementSpan(source, st.offset + st.text.search(/\S/), source[stEnd] === '.' ? stEnd + 1 : stEnd);
          fixes = [
            { start: decl.start, end: decl.end, text: '' },
            { start: uses[0].index, end: uses[0].index + name.length, text: rhs },
          ];
        }
      }
      /* The multi-arm form: the name written in two or more EXCLUSIVE arms
       * of one IF / CASE (a capture here, a capture or another value there)
       * and read after it - the wire is decided per arm and written once
       * (a downstream overview's header_button( )). That is correct code, and
       * "write the call at the control" is no mechanical answer: the control
       * is opened after the branch, so the call would move into every arm
       * together with a handle on that control. Resolving the read per arm
       * is not exact either - an arm may write a method result, and the
       * document carries one value per attribute. So it stays reported,
       * because the attribute still goes unjudged, but as a hint. */
      const method = model.methods.find((x) => at >= x.bodyStart && at < x.end);
      let arms = 0;
      if (method) {
        if (!armsByMethod.has(method)) armsByMethod.set(method, writeArms(method, blankHygiene));
        const writes = armsByMethod.get(method).get(name.toLowerCase()) ?? [];
        const self = writes.find((w) => w.start >= st.offset && w.start < st.offset + st.text.length);
        // writes standing in the same arms answer alike: decided once per path
        const path = self?.arms.length ? `${method.start}|${name.toLowerCase()}|${JSON.stringify(self.arms)}` : null;
        if (path && !armsByPath.has(path)) {
          const others = writes.filter((w) => w !== self && exclusive(w, self));
          armsByPath.set(path, others.length ? 1 + others.filter((w, i) => !others.slice(0, i).some((o) => !exclusive(o, w))).length : 0);
        }
        if (path) arms = armsByPath.get(path);
      }
      report({ member: name, value: m[3], offset: at, ...(fixes ? { fixes } : {}), ...(arms ? { arms, severity: 'hint' } : {}) });
    }
  },
});
