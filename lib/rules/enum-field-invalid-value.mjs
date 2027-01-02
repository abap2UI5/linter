import { defineRule } from '../rule.mjs';
import { rowFieldWrites, rowLiteralFacts } from '../abap-helpers.mjs';
import { blankLiterals, namedArgMarks, parenDepths, parenRegion } from '../abap.mjs';
import { caseMatch, nearMatch } from '../suggest.mjs';
import { enumTypeLabel, enumTypesOf, enumValuesOf } from '../ui5-meta.mjs';

const LITERAL = /^(?:`([^`]*)`|'([^']*)'|\|([^|{}\\]*)\|)$/;
const BRANCHED = /^(?:COND|SWITCH)\s+(?:#|[\w/]+)\s*\(/i;
const CONDITION = /^(?:IF|ELSEIF|CHECK|WHILE|WHEN|AND|OR|NOT)$/;

/* What BAPIRET2-TYPE and MESSAGE … TYPE call it, and sap.m's word for it -
 * the value an ABAP developer most often hands over as it is. */
const MESSAGE_TYPES = { S: 'Success', I: 'Information', W: 'Warning', E: 'Error', A: 'Error', X: 'Error' };

/* The literals a right-hand side can yield, with their offsets: the literal
 * it is, or the branches of a COND/SWITCH. `all` says nothing else is among
 * them (a variable, a call). `text` has its literals intact, `base` is its
 * offset in the source. */
function literalsOf(text, base, out = { list: [], all: true }) {
  const lead = text.length - text.trimStart().length;
  const v = text.trim();
  const m = v.match(LITERAL);
  // trailing blanks: a CHAR literal has none, and a CHAR field drops them
  if (m) { out.list.push({ value: (m[1] ?? m[2] ?? m[3]).trimEnd(), offset: base + lead }); return out; }
  const b = BRANCHED.exec(v);
  const { body, end } = b ? parenRegion(v, b[0].length - 1) : {};
  if (body === undefined || v.slice(end + 1).trim()) { out.all = false; return out; }
  const code = blankLiterals(body);
  const depth = parenDepths(code);
  const marks = [...code.matchAll(/\b(?:THEN|ELSE|WHEN)\b/gi)].filter((k) => depth[k.index] === 0);
  marks.forEach((k, i) => {
    if (/WHEN/i.test(k[0])) return;
    const from = k.index + k[0].length;
    literalsOf(body.slice(from, marks[i + 1]?.index ?? body.length), base + lead + b[0].length + from, out);
  });
  return out;
}

/* Whether the class READS the component `field` of anything: `CASE
 * <row>-type`, `map( row-type )`, `LOOP AT t … WHERE type = `. A field that
 * is read may be mapped before it is shown - `E` seeded from a BAPI return
 * and turned into `Error` by a loop - and which value reaches the view is
 * then a matter of data flow. */
function readsComponent(model, field) {
  // `ASSIGN COMPONENT … OF STRUCTURE`: any field of any row, by a name that may be a variable
  if (/\bASSIGN\s+COMPONENT\b/i.test(model.code)) return true;
  const mention = new RegExp(`->?${field}(?![\\w])(\\s*=(?![=>]))?`, 'gi');
  const filter = new RegExp(`\\b(?:WHERE|KEY)\\b[\\s\\S]*\\b${field}\\s*(?:=|<|>|\\b(?:EQ|NE|IN|CP)\\b)`, 'i');
  for (const st of model.methods.flatMap((m) => m.statements)) {
    const text = model.code.slice(st.start, st.end);
    for (const m of text.matchAll(mention)) {
      // the target of an assignment: nothing but the row it is written to before it
      if (!m[1] || !/^[\w<>~/>-]*$/.test(text.slice(0, m.index).replace(/\[[^\]]*\]/g, '').trim())) return true;
    }
    if (filter.test(text)) return true;
  }
  return false;
}

/* Every write of the attribute `name` (upper case) as { statement, from, to },
 * or null when the class also reads it - see readsComponent( ). Binding it,
 * clearing it and asking IS INITIAL are no reads. */
function attributeWrites(model, name) {
  const writes = [];
  const embedded = new RegExp(`(?<![\\w>-])(?:me->)?${name}(?![\\w])`, 'i');
  const bound = new RegExp(`_bind\\w*\\(\\s*(?:val\\s*=\\s*)?(?:me->)?${name}\\b`, 'gi');
  for (const st of model.methods.flatMap((m) => m.statements)) {
    const t = st.tokens;
    for (let k = 0; k < t.length; k++) {
      if (t[k].kind === 'literal') {
        if (t[k].text[0] === '|' && embedded.test((t[k].text.match(/\{[^}]*\}/g) ?? []).join(' ').replace(bound, ''))) return null;
        continue;
      }
      if (t[k].kind !== 'word' || t[k].upper.split('-')[0] !== name) continue;
      const me = t[k - 1]?.text === '->' && t[k - 2]?.upper === 'ME';
      if (t[k - 1]?.text === '->' && !me) continue; // another object's
      const before = t[k - (me ? 3 : 1)];
      if (!me && model.resolve(name, t[k].start)?.origin !== 'attribute') continue;
      const next = t[k + 1];
      if (t[k].upper === name && next?.text === '=') {
        if (!before) { writes.push({ statement: st, from: next.end, to: t[t.length - 1].end }); continue; }
        // `f( type = … )` names a parameter or a component
        if (!me && !CONDITION.test(before.upper)) continue;
      }
      if (/^CLEAR$/.test(before?.upper ?? '') || next?.upper === 'IS') continue;
      let p = k - (me ? 3 : 1);
      if (t[p]?.text === '=' && t[p - 1]?.upper === 'VAL') p -= 2;
      if (t[p]?.text === '(' && /^_BIND/.test(t[p - 1]?.upper ?? '')) continue;
      return null;
    }
  }
  return writes;
}

/* Whether a later statement of the same block writes the attribute again, so
 * that this value never leaves the method. Other arms of the same IF or CASE
 * do not count: they run instead. */
function overwritten(model, write, writes) {
  const targets = new Set(writes.map((w) => w.statement));
  let depth = 0;
  let otherArm = false;
  for (let st = model.next(write.statement); st && st.keyword !== 'ENDMETHOD'; st = model.next(st)) {
    if (/^(?:IF|LOOP|DO|WHILE|CASE|TRY)$/.test(st.keyword)) depth++;
    else if (/^END(?:IF|LOOP|DO|WHILE|CASE|TRY)$/.test(st.keyword)) {
      if (depth > 0) depth--; else otherArm = false;
    } else if (depth === 0 && /^(?:ELSE|ELSEIF|WHEN|CATCH|CLEANUP)$/.test(st.keyword)) otherArm = true;
    else if (depth === 0 && !otherArm && targets.has(st)) return true;
  }
  return false;
}

/* Whether a write to the field of single rows follows the statement that
 * seeds them - in the same arm, whatever loop or condition it stands in - or
 * stands in another method, which runs nobody here knows when. */
function setLater(model, seed, writes) {
  const method = model.methods.find((m) => m.statements.includes(seed));
  if (!method || writes.some((w) => !method.statements.includes(w))) return true;
  let depth = 0;
  let otherArm = false;
  for (let st = model.next(seed); st && st.keyword !== 'ENDMETHOD'; st = model.next(st)) {
    if (!otherArm && writes.includes(st)) return true;
    if (/^(?:IF|LOOP|DO|WHILE|CASE|TRY)$/.test(st.keyword)) depth++;
    else if (/^END(?:IF|LOOP|DO|WHILE|CASE|TRY)$/.test(st.keyword)) {
      if (depth > 0) depth--; else otherArm = false;
    } else if (depth === 0 && /^(?:ELSE|ELSEIF|WHEN|CATCH|CLEANUP)$/.test(st.keyword)) otherArm = true;
  }
  return false;
}

function check({ data, enumBindings, model, source, src, report }) {
  if (!enumBindings?.size) return;
  const enums = data?.__enums ?? {};
  const keys = data?.__enumKeys ?? {};

  /* A binding hands over the field as it is: no parseValue, which maps an
   * enum KEY to its value for an attribute written in the view. So it is
   * judged by the enum's values, and a key that is no value is wrong here. */
  const judge = (uses, { value, offset }) => {
    for (const { control, member, decl } of uses) {
      const values = enumValuesOf(decl, enums);
      if (!values || values.includes(value)) continue;
      const ofKey = enumTypesOf(decl, enums).flatMap((t) => Object.entries(keys[t] ?? {})).find(([, key]) => key === value)?.[0];
      const near = ofKey ?? caseMatch(value, values) ?? [MESSAGE_TYPES[value]].find((v) => values.includes(v)) ?? nearMatch(value, values);
      report({ control, member, value, memberType: enumTypeLabel(decl, enums), ...(near ? { near } : {}), offset });
      return;
    }
  };

  const facts = rowLiteralFacts(src);
  for (const [table, fields] of enumBindings) {
    if (!table) continue;
    for (const [field, uses] of fields) {
      const rows = (facts.rows ?? []).filter((r) => r.table.toUpperCase() === table);
      const setBy = [];
      const cells = (facts.cells ?? []).filter((c) => c.table === table && c.field === field)
        .map((c) => {
          const st = model.statements.find((s) => c.at > s.start && c.at < s.end);
          if (st) setBy.push(st);
          return literalsOf(src.slice(c.at, st ? st.tokens[st.tokens.length - 1].end : c.at), c.at);
        });
      if (!rows.length && !cells.length) continue;
      if (rowFieldWrites(source, table, field)?.opaque || readsComponent(model, field)) continue;
      const found = cells.flatMap((c) => c.list);
      if (cells.every((c) => c.all)) {
        for (const r of rows) {
          // a loop behind the seed that sets the field decides what is shown
          const seed = model.statements.find((s) => r.offset >= s.start && r.offset < s.end);
          if (cells.length && (!seed || setLater(model, seed, setBy))) continue;
          const origin = model.resolve(table, r.offset)?.origin;
          if (origin === 'local' || origin === 'parameter') continue; // another table of that name
          if (new RegExp(`\\b${field} =`).test(r.body.slice(r.to - r.from))) continue; // the work area's field is set again
          const own = namedArgMarks(src.slice(r.from, r.to)).find((a) => a.name.toUpperCase() === field);
          if (own) found.push(...literalsOf(own.value, r.from + own.vstart).list);
        }
      }
      for (const f of found) if (f.value || !facts.omitted.has(field)) judge(uses, f);
    }
  }

  for (const [field, uses] of enumBindings.get('') ?? []) {
    const attribute = model.attribute(field);
    if (!attribute || attribute.kind === 'constant') continue;
    const writes = attributeWrites(model, field);
    if (!writes) continue;
    // an empty root field is enum-bound-to-initial-field's question
    /* written in two methods: which of them runs last is a matter of calls,
     * not of this statement's block */
    const methodOf = (w) => model.methods.find((m) => m.statements.includes(w.statement));
    if (new Set(writes.map(methodOf)).size > 1) continue;
    const found = writes.filter((w) => !overwritten(model, w, writes)).flatMap((w) => literalsOf(src.slice(w.from, w.to), w.from).list);
    if (!writes.length) {
      const start = src.slice(attribute.start).match(/^\w+\s+TYPE\s[^,.`'|]*\sVALUE\s+(`[^`]*`|'[^']*')/i);
      if (start) found.push(...literalsOf(start[1], attribute.start + start[0].length - start[1].length).list);
    }
    for (const f of found) if (f.value) judge(uses, f);
  }
}

export default defineRule({
  id: 'enum-field-invalid-value',
  severity: 'error',
  category: 'bindings',
  scope: 'app',
  message: (f) => `"${f.value}" goes into a field the view binds to ${f.control} ${f.member}, and it is no value of ${f.memberType}${f.near ? ` (did you mean ${f.near}?)` : ''} — a bound value is not parsed or defaulted, the property setter throws on it and the view does not render. Write the enum value, or bind through an expression that maps the field`,
  check,
});
