import { defineRule } from '../rule.mjs';

/*
 * An attribute of an app class given a data reference to a variable of the
 * method it is written in:
 *
 *   mr_data = REF #( lt_result ).          " lt_result: DATA / DATA( ) of this method
 *   GET REFERENCE OF lt_result INTO mr_data.
 *   mr_row = REF #( <row> ).               " <row> assigned from lt_result
 *
 * A local lives on the method's stack. The reference is a stack reference:
 * once the method returns it is invalid (IS BOUND is false, a dereference
 * dumps), and the draft abap2UI5 writes after the roundtrip cannot carry the
 * variable - at best a copy comes back, not the data the method meant to
 * share. A consumer's maintainer proposed exactly this to avoid copying a
 * table into a public attribute.
 *
 * A warning: the statement compiles, and a method that clears the attribute
 * again, or reads it only before it returns, is correct - which this reader
 * does not follow.
 *
 * What counts as the method's own variable (resolve( ), so the name is the
 * one ABAP resolves there):
 *   - a DATA declaration or an inline DATA( ) / FINAL( ) of that method -
 *     not STATICS, which outlive the call, and not a CONSTANTS;
 *   - a parameter passed BY VALUE (`VALUE( x )`, and every RETURNING one):
 *     the method's own copy. One passed by reference is the caller's data,
 *     an attribute as often as a local - unknown, so not judged (rule 5);
 *   - a field symbol of that method every ASSIGN / LOOP AT … ASSIGNING /
 *     READ TABLE … ASSIGNING of which points into such a variable.
 * The target is an attribute of the class (DATA or CLASS-DATA, `me->`
 * written or not, or a component of one). A reference to another attribute
 * is supported aliasing and silent; NEW #( ) and CREATE DATA are heap
 * objects and never match.
 */
const isOp = (t, text) => t?.kind === 'op' && t.text === text;
const isWord = (t, upper) => t?.kind === 'word' && t.upper === upper;
const base = (t) => (t?.kind === 'word' ? t.text.toLowerCase().split('-')[0] : null);

/* The name a target starts with, `me->` skipped. */
function targetOf(tokens) {
  let k = 0;
  if (isWord(tokens[0], 'ME') && isOp(tokens[1], '->')) k = 2;
  return tokens[k]?.kind === 'word' ? tokens[k] : null;
}

/* What a field symbol of `method` points into, as the names of the sources
 * its assignments read; null when one of them is a shape this does not read. */
function fieldSymbolSources(method, fs) {
  const sources = [];
  for (const s of method.statements) {
    const t = s.tokens.filter((x) => x.kind !== 'pragma');
    const at = t.findIndex((x, k) => x.kind === 'word' && x.text.toLowerCase() === fs
      && (isWord(t[k - 1], 'TO') || isWord(t[k - 1], 'ASSIGNING') || (isOp(t[k - 1], '(') && isWord(t[k - 2], 'FIELD-SYMBOL'))));
    if (at < 0) continue;
    let src = null;
    if (s.keyword === 'ASSIGN') src = t[1];
    else if (s.keyword === 'LOOP' && isWord(t[1], 'AT')) src = t[2];
    else if (s.keyword === 'READ' && isWord(t[1], 'TABLE')) src = t[2];
    if (!src || src.kind !== 'word' || ['COMPONENT', 'TABLE', 'GROUP', 'SCREEN', 'LOCAL'].includes(src.upper)) return null;
    sources.push({ name: base(src), at: s.start });
  }
  return sources.length ? sources : null;
}

/* true for a variable of the method, the names it points into for a field
 * symbol, false for anything else */
function ownVariable(model, method, name, at, depth = 0) {
  const r = model.resolve(name, at);
  if (!r) return false;
  if (r.origin === 'local') {
    if (r.kind === 'data' || r.kind === 'inline') return true;
    if (r.kind === 'field-symbol' && depth === 0) {
      const sources = fieldSymbolSources(method, name);
      const own = Boolean(sources) && sources.every((src) => src.name !== name && ownVariable(model, method, src.name, src.at, 1));
      return own ? [...new Set(sources.map((src) => src.name))].join(', ') : false;
    }
    return false;
  }
  if (r.origin === 'parameter') return r.byValue || r.direction === 'returning';
  return false;
}

/* The statement's reference: { target, operand } tokens, or null. */
function referenceOf(s) {
  const t = s.tokens.filter((x) => x.kind !== 'pragma');
  if (s.keyword === 'GET' && isWord(t[1], 'REFERENCE') && isWord(t[2], 'OF')) {
    const into = t.findIndex((x) => isWord(x, 'INTO'));
    if (into < 4) return null;
    return { operand: t[3], target: targetOf(t.slice(into + 1)) };
  }
  const eq = t.findIndex((x) => isOp(x, '='));
  if (eq < 1 || eq > 3) return null;
  const rhs = t.slice(eq + 1);
  // `REF #( x )` / `REF type( x )`, the whole right-hand side
  if (!isWord(rhs[0], 'REF') || !(isOp(rhs[1], '#') || rhs[1]?.kind === 'word') || !isOp(rhs[2], '(')) return null;
  if (!isOp(rhs[rhs.length - 1], ')')) return null;
  return { operand: rhs[3], target: targetOf(t.slice(0, eq)) };
}

function check({ model, isApp, report }) {
  if (!isApp) return;
  for (const method of model.methods) {
    for (const s of method.statements) {
      const ref = referenceOf(s);
      if (!ref?.target || ref.operand?.kind !== 'word') continue;
      const attr = model.resolve(base(ref.target), s.start);
      if (attr?.origin !== 'attribute' || (attr.kind !== 'data' && attr.kind !== 'class-data')) continue;
      const local = base(ref.operand);
      const own = ownVariable(model, method, local, s.start);
      if (!own) continue;
      report({ value: attr.name, member: local, method: method.name, ...(typeof own === 'string' ? { into: own } : {}), offset: ref.operand.start, dedupe: String(ref.operand.start) });
    }
  }
}

export default defineRule({
  id: 'data-reference-to-local',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => `${f.value} is given a reference to ${f.member}${f.into ? `, which points into ${f.into},` : ','} a variable of the method ${f.method} — the reference is invalid once the method returns, and the draft cannot carry it across the roundtrip; keep the data itself in the attribute, or point it at data that outlives the call (NEW #( ), CREATE DATA, another attribute)`,
  check,
});
