/*
 * inherited-view — the source an app by INHERITANCE builds its view from.
 *
 * The base-app design: `zcl_base` implements z2ui5_if_app, its main( ) calls
 * `render( )`, and render( ) builds the view on `me->` attributes; the
 * concrete app `zcl_sub INHERITING FROM zcl_base` adds attributes, redefines
 * an event handler or a small hook render( ) hands the handle to, and builds
 * nothing itself. What the user sees when zcl_sub runs is zcl_base's render( )
 * with zcl_sub's methods where zcl_sub redefines them. Without this the
 * subclass was "building no view here" and nothing of its own was judged
 * against the view it displays.
 *
 * Nothing here reconstructs. `inheritedSource( )` writes the ONE class the
 * runtime executes - the subclass's own text, byte for byte at the same
 * offsets, and behind it each ancestor's definition and the methods of it
 * the subclass (or a nearer ancestor) does not redefine - and prepareAbap( )
 * runs the one reconstructor over that text (AGENTS.md rule 14). A position
 * at or past `ownLength` is in inherited code, which its own class is judged
 * for: check.mjs drops what is found there.
 *
 * Polymorphism by construction: a method name is emitted once, from the
 * nearest class that implements it, so a hook the subclass redefines is
 * replayed from the redefinition and every other from the ancestor. A
 * `super->m( )` call is rewritten to a call of the ancestor's m under a
 * name of its own, with the same length (`super->` is seven characters,
 * `me->` plus a `_<level>_` prefix too), so the subclass's offsets stay
 * exact: `super->constructor( )` in level 0 becomes `me->_0_constructor( )`
 * and the next implementation above is emitted as `METHOD _0_constructor`.
 *
 * Read only when it is decidable - null otherwise, and the class keeps
 * today's verdict ("unknown is not missing", AGENTS.md rule 5):
 *   - the superclass chain is in the class index up to the class that
 *     declares z2ui5_if_app (inheritsApp( )); above that it may leave the
 *     index, since an outside method a view part were built in would be a
 *     call the replay does not enter, and the reconstruction would not be
 *     complete (prepareAbap( ) then keeps the class's own reading);
 *   - at most ten classes deep (the level is one digit of the prefix);
 *   - an ABSTRACT hook nobody implements has no body - the call stays
 *     unplaced and prepareAbap( ) discards the composition.
 * The order of the appended text is base-most ancestor first, so among the
 * ancestors a nearer one's literal write is the later one (the reconstructor
 * reads "the last write"); the subclass's own text stands in front of all of
 * them - the price of keeping its offsets - and an attribute both it and an
 * ancestor seed with a literal is read with the ancestor's.
 *
 * Builder vocabulary: none (rule 3). The class index (classIndexOf( ) in
 * guide-rules.mjs) carries each class's scrubbed `source`.
 */
import { blankLiterals, splitStatements, topSplit } from './abap.mjs';

const MAX_LEVELS = 10;
const HEAD = /\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)([^.]*)\./i;
const METHOD_BLOCK = /\bMETHOD\s+([\w~/]+)\s*\.([\s\S]*?)\bENDMETHOD\s*\./gi;
const SUPER_CALL = /\bsuper->([\w/]+(?:~\w+)?)(?=\s*\()/gi;

/* The name level `level`'s `super->name( )` reaches: the prefix goes behind
 * an interface's tilde, so initPath( ) - which reads `z2ui5_if_app~main` as
 * `main` - does not take the renamed ancestor main for the class's own. */
function renamed(level, name) {
  const tilde = name.indexOf('~');
  return tilde < 0 ? `_${level}_${name}` : `${name.slice(0, tilde + 1)}_${level}_${name.slice(tilde + 1)}`;
}

/* `super->m(` -> `me->_<level>_m(`, in code only (a literal's content is
 * left alone), same length. */
function rewriteSuperCalls(text, level) {
  const code = blankLiterals(text);
  let out = '';
  let last = 0;
  for (const m of code.matchAll(SUPER_CALL)) {
    out += text.slice(last, m.index) + `me->${renamed(level, text.slice(m.index + 7, m.index + m[0].length))}`;
    last = m.index + m[0].length;
  }
  return out + text.slice(last);
}

/* One class of the chain: its definition statement through ENDCLASS, and
 * its METHOD blocks by lower-case name (the first of a name, as
 * parseHelpers( ) reads them). */
function partsOf(content) {
  const code = blankLiterals(content);
  const head = HEAD.exec(code);
  if (!head) return null;
  const close = /\bENDCLASS\s*\./i.exec(code.slice(head.index));
  if (!close) return null;
  const methods = new Map();
  for (const m of code.matchAll(METHOD_BLOCK)) {
    const key = m[1].toLowerCase();
    // the body starts behind the period of `METHOD name.` (a name has none)
    const from = m.index + m[0].indexOf('.') + 1;
    if (!methods.has(key)) methods.set(key, { name: m[1], body: content.slice(from, from + m[2].length) });
  }
  return {
    name: head[1].toLowerCase(),
    superclass: /\bINHERITING\s+FROM\s+([\w/]+)/i.exec(head[2])?.[1].toLowerCase() ?? null,
    definition: content.slice(head.index, head.index + close.index + close[0].length),
    methods,
  };
}

/* The declaring element of method `name` in a definition (`name IMPORTING
 * …`, of a `METHODS` statement, chained or not), without REDEFINITION - the
 * signature a renamed copy is declared with, so a hook the subclass extends
 * through `super->hook( view )` is still a helper the replay enters. */
function declarationOf(definition, name) {
  for (const stmt of splitStatements(definition)) {
    const head = stmt.text.match(/^\s*(?:CLASS-)?METHODS\b\s*:?/i);
    if (!head) continue;
    for (const part of topSplit(stmt.text.slice(head[0].length), ',')) {
      const el = part.trim();
      const m = /^([\w~/]+)\b([\s\S]*)$/.exec(el);
      if (m && m[1].toLowerCase() === name && !/\bREDEFINITION\b/i.test(m[2])) return m[2];
    }
  }
  return null;
}

/* An ancestor's definition as the composition carries it: ABSTRACT and
 * FINAL dropped from its code (blanked, so nothing moves) - a hook declared
 * `METHODS hook ABSTRACT IMPORTING view TYPE REF TO …` is implemented by
 * the subclass, and read with the keyword in it, it was no helper. */
const plainDefinition = (definition) => {
  const code = blankLiterals(definition);
  return definition.replace(/\b(?:ABSTRACT|FINAL)\b/gi, (w, at) => (code.slice(at, at + w.length).toUpperCase() === w.toUpperCase() ? ' '.repeat(w.length) : w));
};

/**
 * The text the class in `content` (scrubbed ABAP) runs as, with its
 * ancestors of `classIndex` behind it - or null when it has no superclass the
 * index resolves up to an app class. `{ content, ownLength, chain }`:
 * `content` starts with the class's own text unchanged but for the
 * same-length `super->` rewrites, `ownLength` is where the inherited text
 * begins, `chain` the ancestors appended, nearest first.
 */
export function inheritedSource(content, classIndex) {
  if (!classIndex) return null;
  const own = partsOf(content);
  if (!own?.superclass) return null;
  const levels = [own];
  const seen = new Set([own.name]);
  let app = false;
  for (let name = own.superclass; name && name !== 'object' && !seen.has(name);) {
    const facts = classIndex.get(name);
    if (!facts || facts.interface || typeof facts.source !== 'string') break;
    const parts = partsOf(facts.source);
    if (!parts || parts.name !== name) break;
    if (levels.length >= MAX_LEVELS) return null;
    seen.add(name);
    levels.push(parts);
    if (facts.app) app = true;
    name = parts.superclass;
  }
  // the chain has to reach the app class within the index (inheritsApp)
  if (!app) return null;
  const implementers = new Map();
  levels.forEach((lv, i) => {
    for (const key of lv.methods.keys()) {
      if (!implementers.has(key)) implementers.set(key, []);
      implementers.get(key).push(i);
    }
  });
  const appended = [];
  for (let i = levels.length - 1; i >= 1; i--) {
    const lv = levels[i];
    const emitted = [];
    const declared = [];
    for (const [key, method] of lv.methods) {
      const at = implementers.get(key);
      const pos = at.indexOf(i);
      if (pos === 0) { emitted.push(`  METHOD ${method.name}.${rewriteSuperCalls(method.body, i)}ENDMETHOD.`); continue; }
      // reached only through the next implementation below, by super->
      const below = levels[at[pos - 1]].methods.get(key);
      if (!new RegExp(`\\bsuper->${key.replace(/[.*+?^${}()|[\]\\/~]/g, '\\$&')}\\s*\\(`, 'i').test(blankLiterals(below.body))) continue;
      const name = renamed(at[pos - 1], method.name);
      emitted.push(`  METHOD ${name}.${rewriteSuperCalls(method.body, i)}ENDMETHOD.`);
      const sig = levels.slice(i).map((l) => declarationOf(l.definition, key)).find((s) => s !== null);
      if (sig !== undefined) declared.push(`    METHODS ${name}${sig.replace(/\b(?:ABSTRACT|FINAL)\b/gi, '')}.`);
    }
    const definition = plainDefinition(lv.definition);
    const close = /\bENDCLASS\s*\.$/i.exec(definition);
    appended.push(`${definition.slice(0, close.index)}${declared.length ? `  PROTECTED SECTION.\n${declared.join('\n')}\n` : ''}${close[0]}`);
    appended.push(`CLASS ${lv.name} IMPLEMENTATION.\n${emitted.join('\n')}\nENDCLASS.`);
  }
  const own0 = rewriteSuperCalls(content, 0);
  return {
    content: `${own0}\n\n${appended.join('\n\n')}\n`,
    ownLength: content.length,
    chain: levels.slice(1).map((l) => l.name),
  };
}
