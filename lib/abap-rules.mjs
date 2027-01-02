/*
 * abap-rules — checks that need the ABAP class, not just the view tree.
 *
 * These are the abap2UI5-specific defects: the ones that stay silent at
 * runtime because nothing throws. A button whose event nobody handles does
 * nothing; a value bound to a local variable is gone after the roundtrip.
 * No UI5 tooling can see them - they only exist in the relationship
 * between the class and the view it builds.
 *
 * `checkAbapRules( )` is the entry point and the order the rules run in.
 * Every rule is one file under lib/rules/ (scope 'app', or 'class' for those
 * runRules( ) runs from checkAbapHygiene( )); this file reads what several of
 * them need - the ids the views hand out, the dialect, the locals and
 * attributes - and runs each at the place its block used to stand. Two
 * subjects have a dispatcher of their own: lib/frontend-wires.mjs (every
 * _event_client / follow_up_action wire, read once and judged by its rules)
 * and lib/icons.mjs (every sap-icon:// name). What the rules share is in the
 * reader modules - lib/abap-helpers.mjs, lib/lifecycle-rules.mjs,
 * lib/chain-layout.mjs, lib/abap-source.mjs.
 *
 * The rules take the entry point's `report( )`, which collapses repeats and
 * keeps the FIRST finding of a shape - so the order of the calls below is
 * part of the output, not a detail. Every move into a rule file kept it, and
 * the layout rules, which never went through that collapse, still do not.
 */
import obsoleteCustomControl from './rules/obsolete-custom-control.mjs';
import { clientDeclaredEvents, isCall, raisedEventLiterals, staticAttributes, publicAttributes, eventCaseRegions, collapseInlineStructures, guardedEventLiterals, handledEventLiterals, handlesUnspelledEvent } from './abap-helpers.mjs';
import { scrub, parenRegion, blankLiterals, skipWs } from './abap.mjs';
import { abapModel } from './abap-model.mjs';
import { runRules, runRule, lazyFacts } from './rule.mjs';
import { timed } from './timing.mjs';
import { UNIT_RULES } from './rules/index.mjs';
/* The rules of scope 'app' (lib/rule.mjs) are run at their own place below. */
import { checkFrontendWires } from './frontend-wires.mjs';
import { literalElements } from './abap-source.mjs';
/* Re-exported so a consumer that assembles the pipeline itself can reach it:
 * it lives in abap-source.mjs, which no exports-map subpath names, and the
 * entry point that used to be its only route pulls the renderer - and with it
 * http/os/module - into any bundle that imports it. */
export { elementBoundSlots } from './abap-source.mjs';
import { checkIcons } from './icons.mjs';
import { dialectOf } from './builders.mjs';
import { declarationElements } from './reconstruct-model.mjs';
import { isOptInEnabled } from './findings.mjs';
import { multiLineChains } from './chain-layout.mjs';
import { BUNDLED_SETS } from './closed-sets.mjs';
/* The class index checkFiles( ) builds, for a caller judging one source at a
 * time (`classIndex`, below). */
export { classIndexOf } from './guide-rules.mjs';
import { relatedEvents, inheritsDynamicCall, inheritsApp, appHooks, factsOf, mayShowPopup, booleanVariables } from './guide-rules.mjs';

/* An `INTERFACES` statement naming z2ui5_if_app, chained or not, on code
 * with literals blanked. Not anchored to the start of a line, unlike
 * declaresApp( ) of check.mjs: the rules this serves read the statement
 * anywhere (`PUBLIC SECTION. INTERFACES z2ui5_if_app.` on one line), and
 * a fact shared by them may not judge fewer classes than each did. */
const DECLARES_APP_CODE = /\bINTERFACES\b[^.]*\bz2ui5_if_app\b/i;


/* The declaration blocks of a class definition: every line that opens with
 * `DATA`, `DATA:` or `CLASS-DATA` (after blanks - blank lines included),
 * with the text after the keyword's blanks up to the next line that opens
 * with DATA, CLASS-DATA or a section keyword. What
 *   /^\s*(?:CLASS-)?DATA:?\s+([\s\S]*?)(?=^\s*(?:CLASS-)?DATA\b|^\s*(?:METHODS|…|ENDCLASS)\b)/gim
 * captured, read line start by line start: that regex walked a run of blank
 * lines again from each of its line starts, and its lazy body retried the
 * lookahead, itself such a walk, at every character. `head` ends on a line
 * of its own reading ENDCLASS, so every block finds its end. */
const OPENS_DATA = /^(?:CLASS-)?DATA:?\s/i;
const ENDS_DATA = /^(?:(?:CLASS-)?DATA|METHODS|CLASS-METHODS|TYPES|CONSTANTS|INTERFACES|PUBLIC SECTION|PROTECTED SECTION|PRIVATE SECTION|ENDCLASS)\b/i;
function dataBlocks(head) {
  const blocks = [];
  const n = head.length;
  // `^` under the m flag: the start, and after each of the four line terminators
  const eol = (c) => c === '\n' || c === '\r' || c === '\u2028' || c === '\u2029';
  const lineStart = (i) => {
    if (i === 0 || eol(head[i - 1])) return i;
    while (i < n && !eol(head[i])) i++;
    return i + 1;
  };
  // the first non-blank at or after a line start, cached: every line start in
  // a run of blank lines leads to the same one
  let runFrom = -1;
  let runTo = -1;
  const firstNonWs = (i) => {
    if (i < runFrom || i > runTo) { runFrom = i; runTo = skipWs(head, i); }
    return runTo;
  };
  for (let s = 0; s <= n;) {
    const t = firstNonWs(s);
    const open = OPENS_DATA.exec(head.slice(t, t + 12));
    if (!open) { s = lineStart(t + 1); continue; }
    const body = skipWs(head, t + open[0].length - 1);
    let p = lineStart(body);
    while (p <= n && !ENDS_DATA.test(head.slice(firstNonWs(p), firstNonWs(p) + 18))) p = lineStart(firstNonWs(p) + 1);
    if (p > n) break;
    blocks.push(head.slice(body, p));
    s = p;
  }
  return blocks;
}

function instanceAttributes(src) {
  const names = new Set();
  // DATA name TYPE ... / DATA: a TYPE x, b TYPE y - in the class definition.
  // ENDCLASS is re-appended on its own line: the block scan below finds a
  // declaration only up to a TERMINATOR line, and slicing the head right
  // before ENDCLASS used to cut that terminator off — silently dropping the
  // LAST declaration of the definition (latent until binding-to-nonpublic
  // started comparing against this set).
  const defEnd = src.search(/\bENDCLASS\b/i);
  const head = `${defEnd > 0 ? src.slice(0, defEnd) : src}\nENDCLASS`;
  for (const block of dataBlocks(head)) {
    for (const d of collapseInlineStructures(block).split(',')) {
      const n = d.trim().match(/^(\w+)/);
      if (n) names.add(n[1].toUpperCase());
    }
  }
  return names;
}


/* A `WHEN OTHERS.` inside a CASE over the event handles every event there is,
 * including the ones no WHEN names - the dispatcher that ends in
 *
 *     WHEN OTHERS.
 *       client->message_box_display( type = client->get_event( ) ... )
 *
 * handles five message types without naming one of them (abap2UI5/samples app
 * 382). Reading only the WHEN literals reported all five as dead, which is the
 * expensive kind of finding: the reader has to prove the tool wrong.
 *
 * Deliberately conservative in one direction: only a WHEN OTHERS at the event
 * CASE's own level counts - one inside a CASE nested in a handler is that
 * switch's catch-all, not the dispatcher's. Missing a catch-all costs a false
 * hint; inventing one would hide a genuinely dead event, which is worse. */
function hasEventCatchAll(src) {
  return eventCaseRegions(src).some((c) => /\bWHEN\s+OTHERS\b/i.test(c.body));
}


/** What the other classes of the run read of this class as `->name`
 *  (`outsideReads` in the class index, lower case), or null without one. */
function outsideReadsOf(src, classIndex) {
  const own = src.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)/i)?.[1].toLowerCase();
  return classIndex?.get(own)?.outsideReads ?? null;
}

/** Whether another class of the run reads one of this class's PUBLIC
 *  attributes - the reads that stand `unused-public-attribute` and
 *  `unbound-public-attribute` down. Such a stand-down depends on what the RUN
 *  holds, not on the source: the same class named alone (an editor, a
 *  pre-commit hook) is judged and reported. So a waiver of either rule in such
 *  a class is unjudged rather than `unused-directive`, whose deleting fix
 *  would otherwise take out the waiver the single-file run still needs. */
export function publicReadFromOutside(source, classIndex) {
  const src = scrub(source);
  const reads = outsideReadsOf(src, classIndex);
  return Boolean(reads?.size) && publicAttributes(src).some((a) => reads.has(a.name.toLowerCase()));
}


/** Variables declared inline or with DATA inside a method body. */
function localVariables(src) {
  const names = new Set();
  for (const m of src.matchAll(/\bDATA\(\s*(\w+)\s*\)/gi)) names.add(m[1].toUpperCase());
  for (const m of src.matchAll(/\bFIELD-SYMBOLS?\s*<\s*(\w+)\s*>/gi)) names.add(m[1].toUpperCase());
  // DATA lv_x TYPE ... written inside a METHOD ... ENDMETHOD block, in the
  // single form and in the chained `DATA: lv_a TYPE i, lv_b TYPE string.`
  // form - the usual way to declare more than one local, and the one that
  // used to slip past this reader entirely
  for (const body of src.matchAll(/\bMETHOD\b[\s\S]*?\bENDMETHOD\b/gi)) {
    for (const el of declarationElements(body[0], /^DATA$/i)) {
      const m = el.match(/^(\w+)\s+(?:TYPE|LIKE)\b/i);
      if (m) names.add(m[1].toUpperCase());
    }
  }
  return names;
}

/** Literal event names in client->_event( `X` ) / ( 'X' ) / ( |X| ),
 *  mapped to where they are raised. */
function eventNames(src) {
  const names = new Map();
  for (const { name, offset } of raisedEventLiterals(src)) {
    const key = name.toUpperCase();
    if (!names.has(key)) names.set(key, offset);
  }
  return names;
}

/** Is the match at `index` CODE, or text inside a string literal? Both of the
 *  event scans below read a literal (the event name) and so have to run over
 *  the source with its literals intact — which also finds the calls a class
 *  QUOTES: a MessageStrip explaining that "a press is wired with
 *  client->_event( 'GHOST' )" raised no event and handled none. The blanked
 *  copy is offset-for-offset, so the head of a real call is still there and
 *  the head of a quoted one is blanks. */
// case-free like the language: `CLIENT->_EVENT( )` is the same call


/** Event names the class reacts to: check_on_event( `X` ), and constants
 *  compared against get_event( ). A constant reference on either side means
 *  we cannot resolve the name statically - handled by the caller. */
function handledEvents(src) {
  return new Set(handledEventLiterals(src).map((n) => n.toUpperCase()));
}


/* ABAP the SYSTEM refuses, and one thing SLIN reports.
 *
 * The precedent for these living here is `source-line-too-long`, which made
 * exactly this trip: for a consumer whose only gate is `npx abap2ui5lint`, a
 * class that does not activate is the most severe thing this tool can find,
 * and none of them is a view rule. Each one below reached a user through a
 * green CI — abaplint models none of them (measured on 2.120.24 with a control
 * probe in every case), and a systemless pipeline sees an activation error
 * only when somebody imports the transport. */
function checkAbapHygiene({ src, source, report, rules, timings = null, ownObjects = null, abap2ui5 = null, sets = BUNDLED_SETS }) {
  /* The rules of this family that are written as one unit each (lib/rule.mjs,
   * lib/rules/) - they read the shared model of the class, not `src`. */
  /* The model is read lazily, so the first rule to touch it would pay for
   * reading it; under --timing that cost gets its own entry instead. */
  const model = timed(timings, 'abap-model', () => {
    const m = abapModel(source ?? src);
    if (timings) { m.statements; m.methods; } // eslint-disable-line no-unused-expressions
    return m;
  });
  runRules(UNIT_RULES, 'class', { enabled: (id) => isOptInEnabled(rules, id), model, src, source: source ?? src, report, ownObjects, abap2ui5, sets }, { timings });
}


// the XML view attributes the template processor never parses for a binding



/** The legacy-helper half of `obsolete-custom-control` on its own - what a
 *  class on the frozen builder is judged by beside `frozen-view-builder`
 *  (lib/index.mjs), since it reconstructs no document for the view walk. */
export function obsoleteCcHelperFindings(source) {
  const out = [];
  // straight into the list: the collector, which drops `dedupe`, is not in play
  runRule(obsoleteCustomControl, { src: scrub(source), report: (f) => { delete f.dedupe; out.push(f); } });
  return out;
}

/** The models a view of this class can actually resolve a `name>` binding
 *  against: the three the framework attaches to every view slot, plus every
 *  model a `SET_ODATA_MODEL` wire registers under a name of its own
 *  (t_arg = service url, model name, annotation url).
 *
 *  Returns null when the class registers a model under a name that is not a
 *  literal — then the set is not the full truth and no prefix may be called
 *  unknown, the same caution `viewIds` takes. */
export function namedModels(source) {
  const src = scrub(source);
  // device> and message> are set on every view slot (ViewSlots.js), http> on
  // the main view when the app runs over a switched path (View1.controller.js)
  const models = new Set(['device', 'message', 'http']);
  const code = blankLiterals(src);
  for (const call of src.matchAll(/client->(?:_event_client|follow_up_action)\s*\(/gi)) {
    if (!isCall(code, call.index, 'client->')) continue;
    const open = src.indexOf('(', call.index + call[0].length - 1);
    const { body } = parenRegion(src, open);
    // the constant, or the name-shaped literal the dispatcher accepts the
    // same way (case-sensitive, exactly like the runtime)
    if (!/cs_event-set_odata_model\b/i.test(body)
      && !/[`']SET_ODATA_MODEL[`']/.test(body)) continue;
    const tm = body.match(/\bt_arg\s*=\s*VALUE\s+(?:(?:#|\w+)\s*)?\(/i);
    if (!tm) return null; // a wire whose args this pass cannot read at all
    const argOpen = body.indexOf('(', tm.index + tm[0].length - 1);
    const args = literalElements(parenRegion(body, argOpen).body, 0);
    // no second element at all = the default (unnamed) model, which is fine;
    // a non-literal one is a name this pass cannot know
    if (args.length < 2) continue;
    if (args[1].value === null) return null;
    if (args[1].value) models.add(args[1].value);
  }
  return models;
}

/* The findings of one class and the `report( )` that collects them. Repeated
 * identical findings collapse into one (a row template reports the same
 * defect once), but their FIXES do not: every occurrence carries its own
 * span, or `--fix` would need one run per call site.
 *
 * A rule whose every occurrence is a finding of its own - two keyless tables
 * in one class are two declarations to fix - says so with `dedupe` (its
 * offset, as a string). It joins the collapse key and is then dropped: it
 * used to be written into `value`, which is part of the BASELINE key too, so
 * a baselined finding went stale the moment a line was inserted above it. */
function collector() {
  const findings = [];
  const seen = new Map();
  const report = (f) => {
    const key = `${f.type}|${f.control || ''}|${f.member || ''}|${f.value || ''}|${f.dedupe ?? ''}`;
    delete f.dedupe;
    const prev = seen.get(key);
    if (prev) {
      if (f.fixes) (prev.fixes ??= []).push(...f.fixes);
      return;
    }
    seen.set(key, f);
    findings.push(f);
  };
  return { findings, report };
}

/** The source-side rules alone - what a class that builds no view can be
 *  judged by, and all it is judged by under `allClasses`: the round-trip
 *  family (a 256-column line does not import, a BOM or CRLF never stops
 *  diffing), the activation and hygiene rules of checkAbapHygiene( ), and
 *  the released-API check. No view, no wire, no lifecycle: those rules read
 *  an app class, and a helper class has nothing for them to read. */
/** The rule ids checkSourceRules( ) can emit - everything a class that
 *  builds no view is judged by under `allClasses`, and the base of what a
 *  view-less APP class is judged by. A directive in such a class naming any
 *  other rule is unjudged, not unused (index.mjs). `npm test` keeps the set
 *  equal to the ids the four functions below emit. */
export const SOURCE_RULES = Object.freeze(new Set([
  // every class-scoped rule written as a unit reads a class with or without a view
  ...UNIT_RULES.filter((r) => r.scope === 'class').map((r) => r.id),
]));

export function checkSourceRules(source, { rules = null, ownObjects = null, abap2ui5 = null, timings = null, sets = BUNDLED_SETS } = {}) {
  const src = scrub(source);
  const { findings, report } = collector();
  checkAbapHygiene({ src, source, report, rules, timings, ownObjects, abap2ui5, sets });
  return findings;
}

/* The facts of one app class, each computed when a rule first reads it
 * (lazyFacts( ) in rule.mjs). Every `scope: 'app'` rule gets this object as
 * its context; what it destructures is what it reads. A rule that needs a
 * new fact adds it HERE, once, under a name that says what it is - never a
 * second meaning for an existing name. */
function appFacts(source, o, report, reportRaw) {
  const { data, controlIds, containerPages, anchors, enumFields, boolFields, enumBindings, minUi5, abap2ui5, rules, classIndex, timings, sets } = o;
  return lazyFacts({
    source: () => source,
    report: () => report,
    reportRaw: () => reportRaw,
    enabled: () => (id) => isOptInEnabled(rules, id),
    data: () => data,
    controlIds: () => controlIds,
    containerPages: () => containerPages,
    /* id -> what each view of the class puts there: [{ control, filled }],
     * see collectAnchors( ) in properties.mjs */
    anchors: () => anchors,
    enumFields: () => enumFields,
    boolFields: () => boolFields,
    enumBindings: () => enumBindings,
    minUi5: () => minUi5,
    abap2ui5: () => abap2ui5,
    /* the closed sets of abap2UI5 this run judges against (lib/closed-sets.mjs) */
    sets: () => sets,
    classIndex: () => classIndex,
    timings: () => timings,
    /* comments blanked, literals kept: what the rules reading an event name
     * or a bound path out of a call need */
    src: () => scrub(source),
    /* …and literal CONTENT blanked as well. A `client->` written inside a
     * string is prose ABOUT the API, not a call to it, and a sample that
     * documents itself in a MessageStrip is full of those. Every rule that
     * asks WHERE A CALL IS reads this, and the arguments out of `src`.
     * Offset-for-offset the same source, so a fix span computed on it
     * addresses `source` unchanged. */
    code: (f) => blankLiterals(f.src),
    // which builder's vocabulary this class is written in (lib/builders.mjs)
    d: (f) => dialectOf(f.src),
    model: () => abapModel(source),
    /* The ids this class hands out in its views: `)->a( n = `id` v = `x` )`.
     * -> a Set of literal ids, or null when ANY id attribute is built at
     * runtime (a template, a variable, a concatenation) — then the set is not
     * the full truth and no id may be called unknown. Either quote spells the
     * same attribute, and the value may be quoted either way too. The ids the
     * reconstructed tree resolved (controlIds) join the set: they include
     * what a helper chain contributed. `t =` carries an id like `v =` does. */
    viewIds: (f) => {
      const ids = new Set();
      for (const m of f.src.matchAll(new RegExp(`\\b(?:${f.d.att})\\(\\s*n\\s*=\\s*[\`']id[\`']\\s+[vt]\\s*=\\s*([^\\n]*)`, 'gi'))) {
        const literal = m[1].match(/^\s*([`'])([^`']*)\1/);
        if (!literal) return null;
        ids.add(literal[2]);
      }
      for (const id of Object.keys(controlIds ?? {})) if (!/[{}]/.test(id)) ids.add(id);
      return ids.size ? ids : null;
    },
    // a value bound to a local variable is lost after the roundtrip: the
    // instance is serialized, the method stack is not
    locals: (f) => localVariables(f.src),
    attrs: (f) => instanceAttributes(f.src),
    /* CONSTANTS and CLASS-DATA: the model is built from the app's INSTANCE
     * attributes, so a bound static finds no attribute at all */
    statics: (f) => staticAttributes(f.src),
    boolVars: (f) => booleanVariables(f.src),
    /* What commercial-ui5-host calls a RUNTIME URL: served from
     * `/resources/` (`/test-resources/` does not contain that path), or
     * naming the bootstrap script - `sap-ui-core…` / `sap-ui-custom…` up to
     * `.js`, judged per run of name characters. */
    RUNTIME_PATH: () => /\/resources\//,
    bootstrap: () => (text) => [...text.matchAll(/[\w-]+/g)]
      .some((r) => text.startsWith('.js', r.index + r[0].length) && /sap-ui-(?:core|custom)/.test(r[0])),
    /* The events the views raise and the branches handle, plus what the
     * rest of the class's family raises and handles: a handler in the base
     * class or a subclass, a raise in the view helper an app's view is built
     * by (relatedEvents( ) in guide-rules.mjs). Without a class index the
     * class is judged alone. */
    raised: (f) => eventNames(f.src),
    /* what a client CALL declares instead of a view wiring it: the event of
     * timer_set( ), and apart from it the event of a call abap2UI5 removed
     * (clientDeclaredEvents( )) */
    declaredRaised: (f) => clientDeclaredEvents(f.src, f.code),
    related: (f) => relatedEvents(f.src.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)/i)?.[1].toLowerCase(), classIndex),
    relatedRaised: (f) => f.related?.raised ?? null,
    handled: (f) => {
      const handled = handledEvents(f.src);
      for (const n of f.related?.handled ?? []) handled.add(n);
      return handled;
    },
    /* Handler names that are not literals - a constant or variable is not
     * statically knowable, so no event is called unhandled. */
    dynamicHandling: (f) => /check_on_event\s*\(\s*(?:val\s*=\s*)?[a-z_]\w*[-\s)]/i.test(f.src)
      || hasEventCatchAll(f.src) || Boolean(f.related?.dynamic),
    /* what event-without-handler asks beside it: an event the class compares
     * with a constant or a pattern, and one it names in a `<>` guard */
    unspelledHandling: (f) => handlesUnspelledEvent(f.src),
    guardedEvents: (f) => new Set(guardedEventLiterals(f.src).map((n) => n.toUpperCase())),
    /* The wires (frontend-wires.mjs, `scope: 'wire'`): read and judged once,
     * with their findings, and what they leave is the backend events the
     * KEYBOARD_SHORTCUT, START_TIMER and HASH_ATTACH_CHANGED wires raise. */
    frontendRaised: (f) => checkFrontendWires({ src: f.src, code: f.code, report, viewIds: f.viewIds, data, controlIds, containerPages, minUi5, timings, sets }),
    /* How often each PUBLIC attribute's name occurs as a whole word, counted
     * in ONE scan for all of them. Names are `\w` runs (anything else keeps
     * its own regex). */
    publicAttrs: (f) => publicAttributes(f.src),
    wordUses: (f) => {
      const declaredNames = new Set(f.publicAttrs.map((a) => a.name.toLowerCase()).filter((n) => /^\w+$/.test(n)));
      const wordCounts = new Map();
      if (declaredNames.size) {
        for (const w of f.src.matchAll(new RegExp(`\\b(?:${[...declaredNames].join('|')})\\b`, 'gi'))) {
          const k = w[0].toLowerCase();
          wordCounts.set(k, (wordCounts.get(k) || 0) + 1);
        }
      }
      return (name) => (declaredNames.has(name.toLowerCase())
        ? wordCounts.get(name.toLowerCase()) || 0
        : (f.src.match(new RegExp(`\\b${name}\\b`, 'gi')) || []).length);
    },
    /* What the other classes of the run read of this one as `->name`
     * (`outsideReads` in the class index): a caller taking a popup's result
     * back reads it from OUTSIDE, which no single source can see. */
    readFromOutside: (f) => {
      const readOutside = outsideReadsOf(f.src, classIndex);
      return (name) => Boolean(readOutside?.has(name.toLowerCase()));
    },
    inheritedDynamicCall: (f) => inheritsDynamicCall(factsOf(f.src)?.superclass, classIndex),
    /* An app class: it declares z2ui5_if_app itself, or its superclass chain
     * reaches a class of the run that does - the base-app design, where one
     * class implements main( ) and the concrete apps inherit it. A rule of
     * scope 'app' also runs for a class that only builds a view (a views
     * class); one that judges the APP asks this, never the INTERFACES
     * statement alone. */
    isApp: (f) => DECLARES_APP_CODE.test(f.code) || inheritsApp(factsOf(f.src)?.superclass, classIndex) === true,
    /* The methods main( )'s lifecycle dispatch is written in, lower case:
     * `z2ui5_if_app~main` for a class that implements the interface, the
     * hooks its app ancestor's main( ) hands the client to (`app_main`) for
     * one that inherits it - those of them the class implements. A
     * `METHOD z2ui5_if_app~main` is one whatever the definition says (a
     * snippet often shows the method alone). Empty for a class that is no
     * app, or whose ancestor is not in the run. */
    dispatchers: (f) => {
      if (DECLARES_APP_CODE.test(f.code) || /\bMETHOD\s+z2ui5_if_app~main\s*\./i.test(f.code)) return ['z2ui5_if_app~main'];
      const hooks = appHooks(factsOf(f.src)?.superclass, classIndex) ?? [];
      return hooks.filter((h) => new RegExp(`\\bMETHOD\\s+${h}\\s*\\.`, 'i').test(f.code));
    },
    mayShowPopup: () => (name) => mayShowPopup(name, classIndex),
    // the multi-line builder chains, for the layout rules (chain-layout.mjs)
    chains: (f) => multiLineChains(source, f.d),
  });
}

/** Every rule an app class that builds a view is judged by: the
 *  `scope: 'app'` rules of the registry (lib/rules/index.mjs) over the
 *  facts of the class, the wires and icons it names, and the class-scoped
 *  rules every class gets. No rule is named here - a new one is found in
 *  the registry. */
export function checkAbapRules(source, { data = null, controlIds = null, containerPages = null, anchors = null, enumFields = null, boolFields = null, enumBindings = null, minUi5 = '1.71', abap2ui5 = null, rules = null, classIndex = null, ownObjects = null, timings = null, sets = BUNDLED_SETS } = {}) {
  const { findings, report } = collector();
  /* A layout finding (`collapse: false`) is never merged: those are one per
   * chain already, and collapsing two chains with the same deviation would
   * drop the second chain's line - the only thing such a finding offers. */
  const reportRaw = (f) => findings.push(f);
  const facts = appFacts(source, { data, controlIds, containerPages, anchors, enumFields, boolFields, enumBindings, minUi5, abap2ui5, rules, classIndex, timings, sets }, report, reportRaw);

  /* Icon names, over the whole class rather than over the view tree: an icon
   * travels as data at least as often as it travels as an attribute - a
   * column of a bound table, a constant, a status-to-icon mapping - and none
   * of those reach the reconstructed view the property gate walks. */
  for (const f of checkIcons(facts.src, { minUi5, timings })) report(f);
  // the wires are judged whether or not a rule reads what they raise
  void facts.frontendRaised;
  checkAbapHygiene({ src: facts.src, source, report, rules, timings, ownObjects, abap2ui5, sets });
  runRules(UNIT_RULES, 'app', facts, { timings });
  return findings;
}
