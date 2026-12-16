/*
 * guide-rules — five sentences of the app guide and of z2ui5_if_client's
 * ABAP Doc, read as rules (2026-09-25).
 *
 * Each of these was a sentence a reader had to know before writing the call:
 * the guide (docs/agents/building-apps.md, §5 and §6) and the interface's own
 * ABAP Doc state them, and nothing in a systemless pipeline repeated them at
 * the line where they are broken. A probe of every one against linter 0.7.0
 * was silent.
 *
 *   frontend-action-as-backend-event   a cs_event- constant handed to
 *                                      `_event( )`: a backend event named
 *                                      POPUP_CLOSE that closes nothing
 *   popup-display-xml                  `popup_display( xml = )` - the popup
 *                                      takes `val`, the popover `xml`; the
 *                                      mirror of popover-display-val
 *   queue-last-without-no-busy         a per-keystroke wire that queues its
 *                                      last firing and still raises the
 *                                      busy overlay over the field
 *   nest-view-without-destroy          a nested display with no
 *                                      `method_destroy`: every call adds one
 *                                      more fragment
 *   omit-initial-drops-false           `omit_initial = abap_true` on a table
 *                                      whose row carries an abap_bool bound
 *                                      to a property that defaults to true
 *
 * Each of them is a rule file of its own now (lib/rules/<id>.mjs, scope
 * 'app'), run at its place in checkAbapRules( ) with the scrubbed/raw pair
 * and the same report( ) every other rule takes - the entry point's
 * collector collapses repeats and the FIRST finding of a shape wins, so they
 * run after the rules they are neighbours of. What stays here is what they
 * and the rest of the linter share: the class facts and the class index
 * (factsOf, classIndexOf, inheritsCsEvent), CS_EVENT, the destroy method for
 * each nested insert, BOOLEAN_TYPES. Nothing here imports a registry.
 */
import { scrub, blankLiterals } from './abap.mjs';
import { declaredTypesOf } from './reconstruct-model.mjs';
import { builderHelpersOf } from './reconstruct-replay.mjs';
import { raisedEventLiterals, handledEventLiterals, eventCaseRegions } from './abap-helpers.mjs';
import { DYNAMIC_CALL } from './lifecycle-rules.mjs';
import { abapModel } from './abap-model.mjs';

/** The insert/destroy pairs z2ui5_if_client documents on nest_view_display( )
 *  - `addContent` for a Page or a VBox, `addItem` for a List, `addPage` for a
 *  NavContainer - with the `removeAll…` mutator UI5 generates for the same
 *  aggregation. Keyed lower-case (ABAP text, but the value is a UI5 method
 *  name and is written as UI5 spells it). Only these three carry a fix: any
 *  other mutator is reported without one, because the matching remover is a
 *  fact about the anchor control this reader does not resolve. */
export const NEST_DESTROY_BY_INSERT = Object.freeze({
  addcontent: 'removeAllContent',
  additem: 'removeAllItems',
  addpage: 'removeAllPages',
});

/** The ABAP types a boolean is declared with - a row component here, an
 *  attribute or local in `booleanVariables( )` below, whose result (the
 *  `boolVars` fact) feeds manual-init-flag and lifecycle-is-initial too. ONE list, so
 *  `boole_d` and `xsdboolean` are booleans to every rule or to none. A
 *  component of a DDIC type the class does not spell out is not judged - a
 *  rule that cannot see the type would be guessing. */
export const BOOLEAN_TYPES = 'abap_bool|abap_boolean|xsdboolean|boolean|flag|xfeld|boole_d';

/** The names (upper case) a class declares with a boolean type -
 *  `DATA x TYPE abap_bool` - read by unconverted-abap-boolean,
 *  manual-init-flag and lifecycle-is-initial (`boolVars` of appFacts( )). */
export function booleanVariables(src) {
  const vars = new Set();
  for (const m of src.matchAll(new RegExp(`\\b(?:CLASS-)?DATA\\s+(\\w+)\\s+TYPE\\s+(?:${BOOLEAN_TYPES})\\b`, 'gi'))) {
    vars.add(m[1].toUpperCase());
  }
  /* A CHAINED declaration declares more than one name, and only the first of
   * them was ever collected — `DATA: first TYPE abap_bool, second TYPE
   * abap_bool.` left `second` unknown, so writing it into an attribute went
   * unreported while its neighbour on the line above was caught. The chain
   * runs to its terminating `.`; each element is `name TYPE type`. */
  for (const chain of src.matchAll(/\b(?:CLASS-)?DATA:([\s\S]*?)\.\s*$/gim)) {
    for (const m of chain[1].matchAll(new RegExp(`(\\w+)\\s+TYPE\\s+(?:${BOOLEAN_TYPES})\\b`, 'gi'))) {
      vars.add(m[1].toUpperCase());
    }
  }
  return vars;
}

/** A `cs_event-<name>` constant, however the class reaches it:
 *  `client->cs_event-x`, `z2ui5_if_client=>cs_event-x`, `me->client->cs_event-x`
 *  or the bare `cs_event-x` of a class implementing the interface. */
export const CS_EVENT = /^(?:\w+(?:->|=>))*cs_event-(\w+)$/i;

/* A `cs_event` DECLARED here: the structure a CONSTANTS/TYPES/DATA
 * statement opens, or a component typed after another. */
/* An `INTERFACES` statement naming z2ui5_if_app, chained or not - the same
 * test as declaresApp( ) in check.mjs, read on code with literals blanked. */
const DECLARES_APP = /^[^\S\r\n]*INTERFACES\b[^.]*\bz2ui5_if_app\b/im;
const OWN_CS_EVENT = /\b(?:BEGIN\s+OF\s+cs_event\b|cs_event\s+(?:TYPE|LIKE)\b)/i;

/** The first `CLASS … DEFINITION` of a scrubbed source (in a .clas.abap the
 *  global class): its name and the superclass it names in `INHERITING FROM`,
 *  both folded to lower case, and whether the source declares a `cs_event`
 *  of its own. null for a source that defines no class. */
/* What a called app does with the screen, for nav-target-never-displays:
 * 'yes' when the class displays something or hands control on (a display,
 * a leave, a further call), 'unknown' when it gives its client to another
 * object or is not an app at all (that object may display), 'no' when it is
 * an app that does neither - after `nav_app_call( )` the browser keeps the
 * caller's view. */
const SHOWS_CALL = /\bclient\s*->\s*(?:view_display|popup_display|popover_display|nest_view_display|nest2_view_display|nav_app_leave|nav_app_call|_event_nav_app_leave|message_box_display|message_toast_display)\s*\(/i;
const CLIENT_HANDED = /(?:\(\s*(?:me->)?client\s*\)|=\s*(?:me->)?client\s*(?:\)|\b\w+\s*=))|\bclient\s*=\s*(?:me->)?client\b/i;
function showsOf(src) {
  const code = blankLiterals(src);
  if (!DECLARES_APP.test(code)) return 'unknown';
  return ownShowsOf(code, []);
}

/* The same question for the code of ONE class of a family, app or not:
 * 'yes', 'unknown' or 'no'. `hooks` are the methods of the family's app
 * class its main( ) hands the client to - a hand-over to one of those is
 * not to "another object", it is to the subclass's own redefinition, which
 * is judged with that subclass (inheritedShows( )). */
function ownShowsOf(code, hooks) {
  // a method called by a runtime name may display - not decidable
  if (DYNAMIC_CALL.test(code)) return 'unknown';
  if (SHOWS_CALL.test(code)) return 'yes';
  const rest = hooks.length ? code.replace(hookCall(hooks), ' ') : code;
  if (CLIENT_HANDED.test(rest)) return 'unknown';
  return 'no';
}

/* A call of one of `hooks` handing over the client: `app_main( client )`,
 * `me->app_main( client = client )` - what ownShowsOf( ) does not count as
 * giving the client away. */
const hookCall = (hooks) => new RegExp(`(?<![\\w>~-])(?:me\\s*->\\s*)?(?:${hooks.map((h) => h.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('|')})\\s*\\(\\s*(?:\\w+\\s*=\\s*)?(?:me->)?client\\s*\\)`, 'gi');

/* The hooks of an app class: the methods of its own its
 * `z2ui5_if_app~main` hands the client to - `app_main( client )` in the
 * base-app design, where the base implements main( ) once and a concrete
 * app redefines the hook. Lower case, in order; empty for a class that
 * implements no main( ). Read on code with literals blanked. */
function hooksOf(code) {
  const main = /\bMETHOD\s+z2ui5_if_app~main\s*\.([\s\S]*?)\bENDMETHOD\b/i.exec(code);
  if (!main) return [];
  const out = [];
  for (const m of main[1].matchAll(/(?<![\w>~-])(?:me\s*->\s*)?(\w+)\s*\(\s*(?:\w+\s*=\s*)?(?:me->)?client\s*\)/gi)) {
    const name = m[1].toLowerCase();
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/* The interfaces the INTERFACES statements of one definition name, chained
 * or not, lower case, in order: `INTERFACES: a, b ABSTRACT METHODS m.` names
 * a and b. Read on code with literals blanked (a `DATA VALUES x = '.'`). */
function interfacesNamedIn(definition) {
  const out = [];
  for (const m of blankLiterals(definition).matchAll(/(?<![\w-])INTERFACES\b([^.]*)\./gi)) {
    // the colon of a chain is cut in code: `\s*:?([^.]*)` backtracks (CodeQL)
    for (const el of m[1].replace(/^\s*:/, '').split(',')) {
      const name = /^\s*([\w/]+)/.exec(el)?.[1].toLowerCase();
      if (name && !out.includes(name)) out.push(name);
    }
  }
  return out;
}

/** The global interface a scrubbed source defines: its name and the
 *  interfaces it includes (`INTERFACES if_serializable_object.` in
 *  z2ui5_if_app), lower case - or null. */
export function interfaceFactsOf(src) {
  const head = /^\s*INTERFACE\s+([\w/]+)(?=[\s.])(?!\s+(?:DEFERRED|LOAD)\b)/im.exec(src);
  if (!head) return null;
  const close = /\bENDINTERFACE\b/i.exec(src.slice(head.index));
  return { name: head[1].toLowerCase(), interfaces: interfacesNamedIn(src.slice(head.index, close ? head.index + close.index : src.length)) };
}

export function factsOf(src) {
  const m = src.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)([^.]*)/i);
  if (!m) return null;
  const close = /\bENDCLASS\b/i.exec(src.slice(m.index));
  return {
    name: m[1].toLowerCase(),
    superclass: m[2].match(/\bINHERITING\s+FROM\s+([\w/]+)/i)?.[1].toLowerCase() ?? null,
    // the interfaces its DEFINITION names (serializableOf( ))
    interfaces: interfacesNamedIn(src.slice(m.index, close ? m.index + close.index : src.length)),
    csEvent: OWN_CS_EVENT.test(src),
    shows: showsOf(src),
    app: DECLARES_APP.test(blankLiterals(src)),
    // what its main( ) hands the client to (appHooks( ), inheritedShows( ))
    hooks: hooksOf(blankLiterals(src)),
    // what showsOf( ) answers for its code alone, app or not
    ownShows: ownShowsOf(blankLiterals(src), []),
    dynamicCall: DYNAMIC_CALL.test(blankLiterals(src)),
    // displays a popup or popover somewhere (missing-view-display-on-navigated)
    popup: /->\s*(?:popup_display|popover_display)\s*\(/i.test(blankLiterals(src)),
    /* a popup APP: displays a popup and never a view of its own - after a
     * nav_app_call( ) to it the caller's screen stays (message-before-navigation) */
    popupApp: /->\s*popup_display\s*\(/i.test(blankLiterals(src))
      && !/->\s*(?:view_display|nest2?_view_display)\s*\(/i.test(blankLiterals(src)),
  };
}

/* An attribute reached through a reference: `->name` not followed by a `(`
 * (that is a method call). Read on code with literals blanked. */
const ARROW_READ = /->\s*(\w+)\b(?!\s*\()/g;
/* A variable typed as a class: `x TYPE REF TO cls` (a DATA, a parameter),
 * or an inline declaration from `CAST cls( )`, `NEW cls( )` or a static
 * call of the class (`cls=>factory( )`, the popup idiom). */
const TYPE_REF_TO = /\bTYPE\s+REF\s+TO\s+([\w/]+)/gi;
const INLINE_TYPED = /\bDATA\(\s*(\w+)\s*\)\s*=\s*(?:(?:CAST|NEW)\s+([\w/]+)\s*\(|([\w/]+)=>\w+\s*\()/gi;
/* What stands in front of `)->`: the call the parenthesis closes. */
const CALL_HEAD = /(?:\b(?:CAST|NEW)\s+([\w/]+)|([\w/]+)=>\w+)\s*$/i;

/** The classes `code` (scrubbed, literals blanked) reaches attributes of,
 *  and which names: class (lower case) -> Set of attribute names, for the
 *  classes `known` holds other than `own`. A receiver counts when its class
 *  is written down - a variable declared `TYPE REF TO cls` or inline from a
 *  `CAST cls( )` / `NEW cls( )` / `cls=>…( )`, or that expression itself in
 *  front of the arrow. A reference whose type the source does not name is
 *  nobody's. */
function outsideAccesses(code, own, known) {
  const vars = new Map();
  /* Driven by the keyword, not by TYPED_VAR's leading `(\w+)`: that one is
   * tried at every word of the class and was most of what building the
   * index cost (a third of a second over samples-controls, serially, before
   * the first file is judged). The name in front is read back from the
   * keyword, with TYPED_VAR's own boundary. */
  for (const m of code.matchAll(TYPE_REF_TO)) {
    const v = /(?<![\w-])(\w+)\s+$/.exec(code.slice(Math.max(0, m.index - 200), m.index));
    const cls = m[1].toLowerCase();
    if (v && cls !== own && known.has(cls)) vars.set(v[1].toLowerCase(), cls);
  }
  for (const m of code.matchAll(INLINE_TYPED)) {
    const cls = (m[2] ?? m[3]).toLowerCase();
    if (cls !== own && known.has(cls)) vars.set(m[1].toLowerCase(), cls);
  }
  const out = new Map();
  for (const m of code.matchAll(ARROW_READ)) {
    let cls = null;
    const before = code.slice(Math.max(0, m.index - 200), m.index);
    const recv = before.match(/(?:(?:^|[^\w>-])me\s*->\s*|^|[^\w>-])(\w+)\s*$/i);
    if (recv) cls = vars.get(recv[1].toLowerCase()) ?? null;
    else if (/\)\s*$/.test(before)) {
      // walk back to the parenthesis that opens the call
      let depth = 0;
      let i = before.length - 1;
      for (; i >= 0; i--) {
        if (before[i] === ')') depth++;
        else if (before[i] === '(' && --depth === 0) break;
      }
      const head = i > 0 ? before.slice(0, i).match(CALL_HEAD) : null;
      const c = head ? (head[1] ?? head[2]).toLowerCase() : null;
      if (c && c !== own && known.has(c)) cls = c;
    }
    if (!cls) continue;
    if (!out.has(cls)) out.set(cls, new Set());
    out.get(cls).add(m[1].toLowerCase());
  }
  return out;
}

/** What the rules that look past one class need to know about the OTHER
 *  classes of a run: class name (lower case) -> `{ superclass, csEvent,
 *  outsideReads, types }`, read from raw ABAP sources. `types` are the
 *  TYPES the class declares (declaredTypesOf), which a class typing a
 *  component `zcl_x=>ty_s_row` is resolved against (prepareAbap); an
 *  interface is indexed for them alone (`interface: true`). `frontend-action-as-backend-
 *  event` walks the superclass chain; `unbound-public-attribute` and
 *  `unused-public-attribute` read `outsideReads` - the attribute names
 *  another class of the run reaches as `ref->name` through a reference it
 *  types as this class (`TYPE REF TO`, `CAST`, `NEW`, a static factory),
 *  which is how a caller takes a popup's `ms_result` back or sets a value
 *  on the app it calls. checkFiles( ) builds it over the files it is
 *  handed; a caller checking one source at a time passes it as
 *  `classIndex`. */
export function classIndexOf(sources) {
  const index = new Map();
  const readers = [];
  for (const source of sources) {
    const src = scrub(String(source));
    const facts = factsOf(src);
    /* the TYPES it declares, for a class that borrows one (`TYPE
     * zcl_x=>ty_s_row`, deriveModel in reconstruct-model.mjs) - an interface is
     * indexed for its types alone */
    const types = /\bTYPES\b/i.test(src) ? declaredTypesOf(src) : null;
    if (facts && !index.has(facts.name)) index.set(facts.name, { superclass: facts.superclass, source: src, interfaces: facts.interfaces, csEvent: facts.csEvent, shows: facts.shows, app: facts.app, hooks: facts.hooks, code: blankLiterals(src), dynamicCall: facts.dynamicCall, popup: facts.popup, popupApp: facts.popupApp, events: eventFactsOf(src), builderHelpers: builderHelpersOf(src), outsideReads: new Set(), types, dataRefs: dataRefsOf(src, facts.name) });
    else if (!facts) {
      /* an interface: for the TYPES it declares, and for the interfaces it
       * includes (whether a class implementing it is serializable) */
      const intf = interfaceFactsOf(src);
      if (intf && !index.has(intf.name)) {
        index.set(intf.name, { superclass: null, interfaces: intf.interfaces, csEvent: false, shows: null, app: false, dynamicCall: false, outsideReads: new Set(), types: types?.kind === 'interface' ? types : null, interface: true });
      }
    }
    if (src.includes('->')) readers.push({ own: facts?.name ?? null, src });
  }
  for (const { own, src } of readers) {
    for (const [cls, names] of outsideAccesses(blankLiterals(src), own, index)) {
      for (const n of names) index.get(cls).outsideReads.add(n);
    }
  }
  return index;
}

/** The instance attributes typed `REF TO data` that the definition of class
 *  `name` declares, as `[name, visibility]` in source order - what an object
 *  of the class carries into the draft when an app keeps one
 *  (data-reference-below-app-attribute). CLASS-DATA is not part of the
 *  object. */
export function dataRefsOf(src, name) {
  if (!/\bREF\s+TO\s+data\b/i.test(src)) return [];
  const definition = abapModel(src).classes.find((c) => c.part === 'definition' && c.name === name);
  return (definition?.attributes ?? [])
    .filter((a) => a.kind === 'data' && /^ref\s+to\s+data$/i.test(a.type.trim()))
    .map((a) => [a.name, a.visibility]);
}

/** The REF TO data attributes of a class of the index and of each superclass
 *  of it the index holds, as `{ path: 'cls->name', visibility }` - what
 *  data-reference-below-app-attribute reads of a class an app keeps an object
 *  of. null for a class the index does not hold. */
export function heldDataRefs(name, classIndex) {
  const n = String(name).toLowerCase();
  if (!classIndex?.get(n) || classIndex.get(n).interface) return null;
  const refs = [];
  const seen = new Set();
  for (let cls = n; cls && !seen.has(cls);) {
    const facts = classIndex.get(cls);
    if (!facts) break;
    seen.add(cls);
    for (const [a, visibility] of facts.dataRefs ?? []) refs.push({ path: `${cls}->${a}`, visibility });
    cls = facts.superclass;
  }
  return refs;
}

/** What a check of `source` reads out of `classIndex`, as a stable string:
 *  the names other classes read of it (`outsideReads`), and the superclass
 *  chain `inheritsCsEvent( )` walks - each ancestor's facts in order, and the
 *  name where the walk leaves the index. Two runs that give a
 *  class the same string judge it the same way, whatever else the index
 *  holds; the CLI's `--cache` keys a stored result on it, so an edit to a
 *  superclass re-judges its subclasses. */
export function classIndexDeps(source, classIndex) {
  const chain = [];
  const seen = new Set();
  const own = factsOf(scrub(String(source)));
  // what the other classes read of this one (outsideReads), then the chain
  chain.push([...(classIndex?.get(own?.name)?.outsideReads ?? [])].sort());
  // what each class it navigates to does with the screen (nav-target-never-displays,
  // message-before-navigation)
  chain.push(navTargetsOf(String(source)).map((t) => [t, classIndex?.get(t)?.shows ?? null, inheritedShows(t, classIndex), classIndex?.get(t)?.popupApp ?? null]));
  // the types it borrows from another class or interface of the run
  chain.push(borrowedTypesOf(String(source), classIndex));
  // the builder helpers of other classes it calls (replayed by prepareAbap)
  chain.push(calledBuilderHelpersOf(String(source), classIndex));
  // whether each class it references is serializable (nonserializable-attribute)
  chain.push(referencedClassesOf(String(source)).map((c) => [c, serializableOf(c, classIndex), heldDataRefs(c, classIndex), inheritsApp(c, classIndex)]));
  // the events its family raises and handles (event-without-handler, handler-without-event)
  const rel = own ? relatedEvents(own.name, classIndex) : null;
  chain.push(rel ? [[...rel.handled].sort(), [...rel.raised].sort(), rel.dynamic] : null);
  for (let name = own?.superclass; name && name !== 'object' && !seen.has(name);) {
    seen.add(name);
    const facts = classIndex?.get(name) ?? null;
    /* …and the ancestor's text: a subclass that builds no view displays the
     * one its ancestors build (inheritedSource( ), lib/inherited-view.mjs) */
    chain.push(facts ? [name, facts.superclass, facts.csEvent, facts.app, facts.hooks, facts.dynamicCall, facts.popup, facts.source ?? null] : [name]);
    if (!facts) break;
    name = facts.superclass;
  }
  return JSON.stringify(chain);
}

/* The classes a source names in `TYPE REF TO`, lower case, sorted, each once. */
function referencedClassesOf(source) {
  const out = new Set();
  for (const m of blankLiterals(scrub(source)).matchAll(/\bTYPE\s+REF\s+TO\s+([\w/]+)/gi)) out.add(m[1].toLowerCase());
  return [...out].sort();
}

/** Framework classes an app can keep a reference to that do not implement
 *  if_serializable_object (abap2UI5 src/02: `CLASS z2ui5_cl_ui5_view_builder
 *  DEFINITION PUBLIC FINAL CREATE PRIVATE.` names no interface). Read when
 *  the run's index does not hold the class itself. */
export const NONSERIALIZABLE_FRAMEWORK_CLASSES = Object.freeze(['z2ui5_cl_ui5_view_builder']);

/* The interfaces that make an implementing class serializable: the marker
 * itself, and z2ui5_if_app, which includes it. */
const SERIALIZABLE_INTERFACES = new Set(['if_serializable_object', 'z2ui5_if_app']);

/* Whether an interface is, or includes, if_serializable_object: true, false,
 * or null when it or one it includes is not in the index. */
function interfaceSerializable(name, classIndex, seen) {
  if (SERIALIZABLE_INTERFACES.has(name)) return true;
  const facts = classIndex?.get(name);
  if (!facts?.interface || seen.has(name)) return facts?.interface ? false : null;
  seen.add(name);
  let unknown = false;
  for (const i of facts.interfaces ?? []) {
    const v = interfaceSerializable(i, classIndex, seen);
    if (v === true) return true;
    if (v === null) unknown = true;
  }
  return unknown ? null : false;
}

/** Whether instances of class `name` survive the draft: true when it or a
 *  superclass implements if_serializable_object (directly or through an
 *  interface including it), false when the whole chain - every superclass
 *  and every interface - is in the index and none does, null when part of
 *  it is not (unknown is not "not serializable"). A class the index does not
 *  hold is null, except the framework classes of
 *  NONSERIALIZABLE_FRAMEWORK_CLASSES; an interface is null too - the class
 *  behind a `REF TO` it is not known statically. */
export function serializableOf(name, classIndex) {
  const n = String(name).toLowerCase();
  const seen = new Set();
  let unknown = false;
  for (let cls = n; cls && cls !== 'object';) {
    const facts = classIndex?.get(cls);
    if (!facts) return cls === n && NONSERIALIZABLE_FRAMEWORK_CLASSES.includes(cls) ? false : null;
    if (facts.interface || seen.has(cls)) return null;
    seen.add(cls);
    for (const i of facts.interfaces ?? []) {
      const v = interfaceSerializable(i, classIndex, new Set());
      if (v === true) return true;
      if (v === null) unknown = true;
    }
    cls = facts.superclass;
  }
  return unknown ? null : false;
}

/* The builder helpers (builderHelpersOf( )) of other classes of the index
 * that `source` calls as `owner=>method(`, as a stable list. */
function calledBuilderHelpersOf(source, classIndex) {
  if (!classIndex) return [];
  const out = [];
  for (const m of blankLiterals(scrub(source)).matchAll(/(?<![\w/])([\w/]+)\s*=>\s*(\w+)\s*\(/g)) {
    const h = classIndex.get(m[1].toLowerCase())?.builderHelpers?.get(m[2].toLowerCase());
    const key = `${m[1].toLowerCase()}=>${m[2].toLowerCase()}`;
    if (h && !out.some((o) => o[0] === key)) out.push([key, h.kind, h.chain ?? null, h.def?.body ?? null]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/* The declared types of every class or interface of the index that `source`
 * names a type of (`owner=>type`), as a stable list - what deriveModel copies
 * in. A whole owner, not the one type: the type may be built from others of
 * the same owner. */
function borrowedTypesOf(source, classIndex) {
  if (!classIndex) return [];
  const owners = new Set();
  for (const m of blankLiterals(scrub(source)).matchAll(/(?<![\w/])([\w/]+)\s*=>\s*\w+/g)) {
    const owner = m[1].toLowerCase();
    if (classIndex.get(owner)?.types) owners.add(owner);
  }
  return [...owners].sort().map((owner) => {
    const t = classIndex.get(owner).types;
    return [owner, [...t.structs].sort(), [...t.tables].sort(), [...t.open].sort(), [...(t.scalars ?? [])].sort()];
  });
}

/** The classes `source` hands to `nav_app_call( )` by name - a
 *  `cls=>factory( … )`, `NEW cls( … )` or `CAST … ( NEW cls( ) )` written as
 *  the argument - lower case, in order, each once. */
export function navTargetsOf(source) {
  const code = blankLiterals(scrub(String(source)));
  const out = [];
  for (const m of code.matchAll(/\bnav_app_call\s*\(\s*(?:app\s*=\s*)?(?:NEW\s+([\w/]+)\s*\(|([\w/]+)\s*=>\s*\w+\s*\()/gi)) {
    const name = (m[1] || m[2]).toLowerCase();
    if (name !== '#' && !out.includes(name)) out.push(name);
  }
  return out;
}

/* Anything that could raise or handle an event - a class without it has no
 * event facts worth computing. */
const EVENT_WORD = /_event\b|\bget_event\b|\bcheck_on_event\b|-event\b|onclose/i;

/** The events a class raises and handles by LITERAL name (upper case), and
 *  whether its handling is dynamic (a `check_on_event( lv_x )`, a `WHEN
 *  OTHERS` in the event CASE) - the facts event-without-handler and
 *  handler-without-event read off the OTHER classes of its family
 *  (relatedEvents( )). Null for a class that mentions no event. */
function eventFactsOf(src) {
  if (!EVENT_WORD.test(src)) return null;
  const raised = new Set(raisedEventLiterals(src).map((r) => r.name.toUpperCase()));
  for (const m of src.matchAll(/\bonclose\s*=\s*[`'|]([A-Z0-9_]+)[`'|]/gi)) raised.add(m[1].toUpperCase());
  for (const m of src.matchAll(/"onClose"\s*:\s*"(\w+)"/g)) raised.add(m[1].toUpperCase());
  const handled = new Set(handledEventLiterals(src).map((n) => n.toUpperCase()));
  const dynamic = /check_on_event\s*\(\s*(?:val\s*=\s*)?[a-z_]\w*[-\s)]/i.test(src)
    || eventCaseRegions(src).some((c) => /\bWHEN\s+OTHERS\b/i.test(c.body));
  return { raised, handled, dynamic };
}

/* Whether the class of this index entry is an app, own or inherited. */
const entryIsApp = (facts, classIndex) => Boolean(facts?.app) || inheritsApp(facts?.superclass, classIndex) === true;

/** The events the rest of a class's FAMILY raises and handles, for the two
 *  event rules: an app's handler often sits in its base class (one
 *  `on_event( )` dispatching for every subclass) or in a subclass
 *  redefining the hook, and its view is often built by a helper class that
 *  raises the events on its behalf. So:
 *
 *    family    the ancestors in the index, and every class of the index
 *              whose chain passes through this one (its descendants)
 *    an app    sees the family's handlers and raises, plus the raises of
 *              every class of the run that is no app (a view helper)
 *    no app    a helper building views for apps: sees the handlers of
 *              every app of the run
 *
 *  `dynamic` is true when one of the classes whose handlers count handles
 *  dynamically - then no handled set is knowable. Null without an index or
 *  for a class it does not hold. */
export function relatedEvents(name, classIndex) {
  const own = classIndex?.get(name);
  if (!own) return null;
  const handled = new Set();
  const raised = new Set();
  let dynamic = false;
  const add = (facts, { handlers = true, raises = true } = {}) => {
    const e = facts?.events;
    if (!e) return;
    if (handlers) { for (const n of e.handled) handled.add(n); dynamic ||= e.dynamic; }
    if (raises) for (const n of e.raised) raised.add(n);
  };
  const ancestors = new Set();
  for (let n = own.superclass; n && n !== 'object' && !ancestors.has(n);) {
    const facts = classIndex.get(n);
    if (!facts) break;
    ancestors.add(n);
    add(facts);
    n = facts.superclass;
  }
  const isApp = entryIsApp(own, classIndex);
  for (const [other, facts] of classIndex) {
    if (other === name || ancestors.has(other) || facts.interface) continue;
    const seen = new Set();
    let descendant = false;
    for (let n = facts.superclass; n && n !== 'object' && !seen.has(n);) {
      if (n === name) { descendant = true; break; }
      seen.add(n);
      n = classIndex.get(n)?.superclass;
    }
    if (descendant) add(facts);
    else if (isApp && !entryIsApp(facts, classIndex)) add(facts, { handlers: false });
    else if (!isApp && entryIsApp(facts, classIndex)) add(facts, { raises: false });
  }
  return { handled, raised, dynamic };
}

/** Whether a class with this superclass is an app by inheritance: true when
 *  an ancestor in the index implements z2ui5_if_app (`INTERFACES
 *  z2ui5_if_app`), false when the chain ends without one, null when it
 *  leaves the index - a superclass the run does not hold is not judged. */
export function inheritsApp(superclass, classIndex) {
  const seen = new Set();
  for (let name = superclass; name && name !== 'object';) {
    const facts = classIndex?.get(name);
    if (!facts || seen.has(name)) return null;
    if (facts.app) return true;
    seen.add(name);
    name = facts.superclass;
  }
  return false;
}

/** The hooks of the app class a superclass chain reaches (hooksOf( )): the
 *  methods its main( ) hands the client to, which a concrete app of the
 *  base-app design redefines as its dispatcher. null where the chain leaves
 *  the index or reaches no app - unknown, not "no hooks". */
export function appHooks(superclass, classIndex) {
  const seen = new Set();
  for (let name = superclass; name && name !== 'object';) {
    const facts = classIndex?.get(name);
    if (!facts || seen.has(name)) return null;
    if (facts.app) return facts.hooks ?? [];
    seen.add(name);
    name = facts.superclass;
  }
  return null;
}

/** What an app of the base-app design does with the screen, over its whole
 *  family (nav-target-never-displays): `name` and every ancestor up to the
 *  app class, each judged on its own code, a hand-over of the client to the
 *  family's hooks not counted. 'yes' when one of them displays, 'unknown'
 *  when one may (a dynamic call, the client given away) or the chain leaves
 *  the index, else 'no'. null for a class that is no inherited app. */
export function inheritedShows(name, classIndex) {
  const facts = classIndex?.get(name);
  if (!facts || facts.app || inheritsApp(facts.superclass, classIndex) !== true) return null;
  const hooks = appHooks(facts.superclass, classIndex) ?? [];
  let verdict = 'no';
  const seen = new Set();
  for (let n = name; n && n !== 'object' && !seen.has(n);) {
    const f = classIndex.get(n);
    if (!f) return 'unknown';
    const own = f.code == null ? 'unknown' : ownShowsOf(f.code, hooks);
    if (own === 'yes') return 'yes';
    if (own === 'unknown') verdict = 'unknown';
    if (f.app) break;
    seen.add(n);
    n = f.superclass;
  }
  return verdict;
}

/** Whether the class `name` of the index - or an ancestor of it - may
 *  display a popup or popover: the app a navigated branch returns from may
 *  then have shown a dialog over the caller's view instead of a view of its
 *  own. False for a class the index does not hold. */
export function mayShowPopup(name, classIndex) {
  const seen = new Set();
  for (let n = name; n && n !== 'object' && !seen.has(n);) {
    const facts = classIndex?.get(n);
    if (!facts) return false;
    if (facts.popup) return true;
    seen.add(n);
    n = facts.superclass;
  }
  return false;
}

/** Whether an ancestor in the index calls a method by a runtime name
 *  (`CALL METHOD obj->(name)`, `CREATE OBJECT … TYPE (name)`) - what a
 *  subclass's re-display may go through. */
export function inheritsDynamicCall(superclass, classIndex) {
  const seen = new Set();
  for (let name = superclass; name && name !== 'object' && !seen.has(name);) {
    const facts = classIndex?.get(name);
    if (!facts) return false;
    if (facts.dynamicCall) return true;
    seen.add(name);
    name = facts.superclass;
  }
  return false;
}

/** Whether a class with this superclass inherits a `cs_event`: true when an
 *  ancestor in the index declares one, false when the chain ends (no
 *  superclass, or `object`) without one, null when it leaves the index. */
export function inheritsCsEvent(superclass, classIndex) {
  const seen = new Set();
  for (let name = superclass; name && name !== 'object';) {
    const facts = classIndex?.get(name);
    if (!facts || seen.has(name)) return null;
    if (facts.csEvent) return true;
    seen.add(name);
    name = facts.superclass;
  }
  return false;
}

