/*
 * reconstruct-replay — the replay of the builder calls a class makes: the
 * linear factory chain (`extractDocs( )`), the handle-aware replay through
 * the class's own helpers and other classes' (`extractDocsWithHelpers( )`,
 * `runStatements( )`, `builderHelpersOf( )`) and the tree it builds
 * (`applyToken( )`), with the IF / CASE arms a write sits in (`ARMS`). The
 * verbs are read by their ROLE through lib/builders.mjs, which owns the
 * vocabulary.
 *
 * Part of the reconstructor, whose one entry point is `prepareAbap( )` in
 * lib/reconstruct.mjs; it builds on lib/reconstruct-resolve.mjs.
 */
import { runRule } from './rule.mjs';
import duplicateProperty from './rules/duplicate-property.mjs';
import excessShut from './rules/excess-shut.mjs';
import attributeWithoutElement from './rules/attribute-without-element.mjs';
import builderCallRaises, { invalidXmlName } from './rules/builder-call-raises.mjs';
import displayRootMismatch from './rules/display-root-mismatch.mjs';
import { scrub, parenRegion, topSplit, parseNamedArgs, namedArgMarks, skipWs, wordEnd, ciAt, skipLiteral, blankLiterals } from './abap.mjs';
import { dialectOf, BUILDERS } from './builders.mjs';
import { abapModel, statementSpans } from './abap-model.mjs';
import { noteUnread, LITERAL_FALSE, SKIP, escapeLiteral, literalBranches, isOp, OWN, unreadState, assignmentHead, withoutCallKeywords, makeResolver } from './reconstruct-resolve.mjs';

/* The IF / CASE keyword a statement starts with - IF, ELSEIF, ELSE, ENDIF,
 * CASE, WHEN, ENDCASE - read from the statement's first token (statementSpans( )
 * of lib/abap-model.mjs); null for any other statement, one that starts with
 * a pragma included. A keyword in any case is the keyword, and the keyword is
 * the whole word: `if_x->m( )` and `else-x = 1.` (a component of a structure
 * named `else`) start with none - the regular expression this replaced
 * (`ELSE\b`) read the second as an ELSE and split one arm in two. */
const BRANCH_KEYWORDS = new Set(['IF', 'ELSEIF', 'ELSE', 'ENDIF', 'CASE', 'WHEN', 'ENDCASE']);
function branchKeyword(tokens) {
  const first = tokens[0];
  return first?.kind === 'word' && BRANCH_KEYWORDS.has(first.upper) ? first.upper : null;
}

// ---------------------------------------------------------------------------
// Builder calls -> node trees
// ---------------------------------------------------------------------------
/* Attach one attribute. The builder refuses a name that is already on the
 * element (`ASSERT NOT line_exists( t_pair[ n = n ] )`) — it dumps rather
 * than render invalid XML with the attribute twice, so the second write is
 * reported and dropped, exactly as ABAP would refuse it. */
/* An event argument read from the UI5 event itself:
 *   client->_event( val = `X` t_arg = VALUE #( ( `${$parameters>/item}` ) ) )
 * The reconstruction replaces the whole _event( ) call with a stub handler,
 * so the parameter names would be lost - they are recorded on the node
 * instead, where the property gate can hold them against the control that
 * fires the event. Only the first path segment is a metadata member; what
 * follows addresses fields of the object it yields. */
function recordEventParams(target, raw, member, offset) {
  for (const m of String(raw).matchAll(/\$parameters>\/(\w+)/g)) {
    (target.eventParams ??= []).push({ name: m[1], member, offset });
  }
  /* The same for `$source>/name`: UI5 binds the event's SOURCE control as a
   * ManagedObjectModel, so the first segment is a member of that control -
   * a property, an aggregation, an association - and a typo resolves to
   * undefined with no error anywhere, exactly like a parameter. */
  for (const m of String(raw).matchAll(/\$source>\/(@?\w+)/g)) {
    (target.sourceParams ??= []).push({ name: m[1], member, offset });
  }
}

/* The IF / CASE arms the replay is in, outermost first: one frame per open
 * IF or CASE, `[id, arm]` - `id` unique for the run, `arm` counted up at
 * every ELSEIF, ELSE and WHEN. runStatements( ) keeps it, through the
 * helpers it calls; addAttr( ) hands a copy to duplicate-property, which
 * then tells two writes in exclusive arms of one IF (`IF number. a( type =
 * Number ) ELSEIF secret. a( type = Password )`, abap2UI5-addons/
 * abap-cloud-gui) from two writes that both run. */
const ARMS = [];
let armSeq = 0;
const NO_ARMS = Object.freeze([]);
// the arms each attribute was written in, beside the tree: an attribute stays `[name, value, offset]`
const ATTR_ARMS = new WeakMap();
const armsOf = (attr) => ATTR_ARMS.get(attr);

function addAttr(target, name, value, offset, structure) {
  const arms = ARMS.length ? ARMS.map((f) => [f[0], f[1]]) : NO_ARMS;
  // a second write of one attribute is dropped, reported or not
  if (runRule(duplicateProperty, { target, name, offset, arms, armsOf, report: (f) => structure?.push(f) })) return;
  const attr = [name, value, offset];
  ATTR_ARMS.set(attr, [arms]);
  target.attrs.push(attr);
}

/* apply one navigation token to a live stack (mutates the tree). `role` is
 * what the verb DOES ('open'|'leaf'|'att'|'shut'), not how the dialect at
 * hand spells it. */
function applyToken(role, body, stack, resolveExpr, notes, structure, offset, d) {
  if (role === 'shut') {
    if (!runRule(excessShut, { depth: stack.length, offset, report: (f) => structure?.push(f) })) stack.pop();
    return;
  }
  if (role === 'att') {
    /* The arguments by NAME, in whatever order they were written - ABAP
     * passes named parameters in any order, and `a( v = … n = … )` is the
     * call `a( n = … v = … )` is. `v`/`b`/`t` used to be read as everything
     * after their `=` up to the closing paren, so with the name written
     * second the value was `… n = \`value\`` - unresolvable, dropped with a
     * note, and the attribute gone from every gate's view of the class. The
     * splitter is paren- and literal-aware: a `_bind( val = … )` inside the
     * value is not an argument of `a( )`. Each match keeps the regex-match
     * shape the code below reads (`[1]` the value, `[2]` the name). */
    const args = parseNamedArgs(body);
    const argOf = (name) => (args[name] ? [null, args[name]] : null);
    const named = nameOf(args.n, resolveExpr, offset);
    const nm = named !== null ? [null, null, named] : null;
    const vm = argOf('v');
    /* `a( b = flag )` renders `true`/`false` in the builder itself. Which
     * of the two it is at runtime is not statically knowable, so it
     * reconstructs as `true` — the attribute is validated as a boolean
     * either way, and only the VALUE would differ. Except where the value
     * is a LITERAL that is not `abap_true`: the builder writes
     * `COND #( WHEN b = abap_true THEN \`true\` ELSE \`false\` )`, so
     * `abap_false`, `space` and a blank literal are `false` as surely as
     * `abap_true` is `true` - and reading `enabled="false"` as "true" made
     * a disabled Input an input nobody reads back
     * (editable-control-without-binding on samples-stack app 484). */
    const bm = !vm && d.boolParam ? argOf('b') : null;
    /* `a( t = text )` is `v` with the builder's literal escaping applied: the
     * value resolves like a `v` value and is then escaped the way the class
     * escapes it, so the reconstructed attribute carries what the running
     * view carries. Before this branch a `t` attribute was an "unparsed
     * attribute call" - dropped from the view with nothing but a note. */
    const tm = !vm && !bm && d.textParam ? argOf('t') : null;
    /* What the builder refuses (builder-call-raises): no value at all, or
     * more than one of v, b and t. An empty `v` beside b or t is tolerated
     * by the class, so `v` counts only where the source shows it has
     * content. */
    /* `a( \`visible\` )`: the one positional argument is `n`, the only
     * parameter that is not optional - and nothing else is passed */
    const lone = !nm ? body.match(/^\s*([`'])([^`']*)\1\s*$/) : null;
    if (lone) runRule(builderCallRaises, { kind: 'no-value', member: lone[2], offset, report: (f) => structure?.push(f) });
    if (nm) {
      const has = (p) => args[p] !== undefined;
      const certainV = has('v') && (/^(?:`[^`]|'[^']|\|[^|])/.test(args.v.trim()) || /^(?:me->)?\w*client->/i.test(args.v.trim()));
      const given = (certainV ? 1 : 0) + (has('b') ? 1 : 0) + (has('t') ? 1 : 0);
      if (!has('v') && !has('b') && !has('t')) runRule(builderCallRaises, { kind: 'no-value', member: nm[2], offset, report: (f) => structure?.push(f) });
      else if (given > 1) runRule(builderCallRaises, { kind: 'two-values', member: nm[2], offset, report: (f) => structure?.push(f) });
    }
    const cur = stack[stack.length - 1];
    const target = cur.children.length ? cur.children[cur.children.length - 1] : cur;
    if (!nm || !(vm || bm || tm)) {
      noteUnread(notes, `unparsed attribute call: ${body.slice(0, 60)}`, offset);
      /* A NAME that does not resolve (`n = |xmlns:{ prefix }|`, `n = lv_attr`)
       * is still an attribute written on the element - and it may be any
       * one, a namespace declaration for any prefix included. Marked, so
       * undeclared-namespace does not call a prefix missing that this
       * element may well declare: unknown is not missing. */
      if (!nm && args.n !== undefined && (vm || bm || tm) && target.name !== null) target.unresolvedAttrName = true;
      return;
    }
    // an attribute on the bare factory root: there is no element to carry it,
    // and both builders assert on exactly that
    if (target.name === null) {
      /* …but a namespace declared on an element whose name could not be read
       * is in scope below it all the same */
      if (target.unresolvedName && /^xmlns(?::|$)/.test(nm[2]) && vm) {
        const uri = resolveExpr(vm[1], offset);
        if (uri === SKIP) (target.unresolvedAttrs ??= new Set()).add(nm[2]);
        else target.attrs.push([nm[2], uri, offset]);
        return;
      }
      runRule(attributeWithoutElement, { target, member: nm[2], offset, report: (f) => structure?.push(f) });
      return;
    }
    if (bm) { addAttr(target, nm[2], LITERAL_FALSE.test(bm[1].trim()) ? 'false' : 'true', offset, structure); return; }
    const raw = (vm ?? tm)[1];
    const resolved = resolveExpr(raw, offset);
    const val = tm && resolved !== SKIP ? escapeLiteral(resolved) : resolved;
    /* An attribute whose value cannot be resolved AT ALL - `COND #( … )`,
     * `SWITCH #( … )` - is dropped rather than invented, because a made-up
     * value would be judged as if the author had written it. But the fact
     * that the attribute WAS written is real, and a rule asking only that
     * (is this button named? does this control have a press?) has to be able
     * to see it. Reading a dropped `text` as "no text" reported three
     * correctly labelled buttons as unusable with a screen reader. */
    if (val === SKIP) {
      (target.unresolvedAttrs ??= new Set()).add(nm[2]);
      // where it was written: the rules that judge the NAME report there
      if (offset !== null && offset !== undefined) (target.unresolvedAt ??= new Map()).set(nm[2], offset);
      // the expression as written: what --print-view shows in its place
      (target.unresolvedValues ??= new Map()).set(nm[2], raw.trim());
      /* …unless every value it can take is written out: a `COND #( )` or a
       * `SWITCH #( )` whose every branch is a literal - `COND #( WHEN n = 1
       * THEN \`Emphasized\` ELSE \`Default\` )` - has a closed set of
       * values, and each of them can be judged the way a literal is. Kept
       * apart from the document (it still carries neither), as the values
       * the rules judge one by one. */
      const values = literalBranches(raw, resolveExpr, notes, 0, offset);
      if (values) (target.branchValues ??= new Map()).set(nm[2], { values: tm ? values.map(escapeLiteral) : values, offset, noElse: Boolean(values.noElse) });
      return;
    }
    // the value is a guess (a LOOP variable, a work-area field): keep it, the
    // render gate still needs a well-formed document, but mark it so the rules
    // that judge the value itself leave it alone
    let value = val;
    if (resolveExpr.guessed) {
      (target.guessedAttrs ??= new Set()).add(nm[2]);
      /* An id is the one guessed value the DOCUMENT cannot carry twice: UI5
       * refuses a duplicate id outright, so two loop-built ids that both
       * collapse to the same string kill the render of a view that is fine at
       * runtime, where they differ per row. Making the guess unique per
       * occurrence is also the more faithful one - it is what the loop does.
       * The offset is unique within the file and deterministic, so the same
       * source always reconstructs to the same document. */
      if (nm[2] === 'id' && offset !== null && offset !== undefined) value = `${val}_g${offset}`;
    }
    recordEventParams(target, raw, nm[2], offset);
    addAttr(target, nm[2], value, offset, structure);
    return;
  }
  /* `ele( c_page )` is `ele( n = c_page )`: one argument without a name is
   * `n`, the only parameter that is not optional. Both are read the same
   * way - only the literal used to be read where no name was written, so a
   * constant there left the element out of the view. */
  const args = parseNamedArgs(body);
  const lone = args.n === undefined ? body.slice(0, namedArgMarks(body)[0]?.nameStart).trim() : null;
  /* …and the namespace like the name. `ns = c_form` used to be read as NO
   * namespace, and the SimpleForm of a correct class was reported as
   * sap.m.SimpleForm, a control that does not exist. */
  const ns = nsOfCall(args.ns, resolveExpr, offset);
  const named = ns === UNREAD_NS ? null : nameOf(args.n ?? lone, resolveExpr, offset);
  /* A name that does not resolve (a parameter, a computed string) still
   * OPENS an element: the chain descends into it and closes it with its own
   * end( ). Dropping the call used to reparent its children into the
   * element above and count its end( ) against that one - a false
   * `unknown-property` on the children's attributes and a false
   * `excess-shut`. The placeholder carries no name, so toXml( ) and the walk
   * look through it the way they do through the document wrapper, and the
   * attributes written on it are kept off the element above. */
  /* …and what it refuses of an element (builder-call-raises): a prefix with
   * a colon, a prefixed name beside a prefix, a name that is no XML name. */
  {
    const raise = (kind, value = null) => runRule(builderCallRaises, { kind, member: named ?? '', value, offset, report: (f) => structure?.push(f) });
    if (ns !== UNREAD_NS && ns?.includes(':')) raise('ns-colon', ns);
    else if (ns && named !== null && named.includes(':')) raise('name-prefix', ns);
    else if (named !== null && invalidXmlName(named)) raise('invalid-name');
  }
  if (named === null) noteUnread(notes, `unparsed element call: ${body.slice(0, 60)}`, offset);
  const node = { name: named, ns: ns === UNREAD_NS ? null : ns, attrs: [], children: [], offset, ...(named === null ? { unresolvedName: true } : {}) };
  const cur = stack[stack.length - 1];
  cur.children.push(node);
  if (role === 'open') stack.push(node);
}

/* The element or attribute NAME an `n =` argument gives: a `\`Page\`` or
 * `'Page'` literal is its text, and anything else is read through the
 * resolver - a CONSTANT (`n = c_page`, `n = zcl_x=>c_title`) is the one
 * form a port writes it in, and the resolver already knows its value. A
 * guess is no name, and neither is the value one IF / CASE arm gave it.
 * Null when it does not resolve. */
function nameOf(raw, resolveExpr, offset) {
  if (!raw) return null;
  const lit = raw.match(/^([`'])([^`']*)\1$/);
  if (lit) return lit[2];
  const v = resolveExpr(raw, offset);
  return v === SKIP || resolveExpr.guessed || resolveExpr.oneOfMany || typeof v !== 'string' ? null : v;
}

/* The prefix an `ns =` argument gives, read the way a name is: null where the
 * call passes none, UNREAD_NS where it passes one this source does not show.
 * A control of an unknown library is an unknown control - judged as one of
 * the default namespace it would be a wrong one - so the element is opened as
 * a placeholder, like one whose name does not resolve. The exception is a
 * helper's own optional parameter the call leaves out (`r = io->ele( n = iv_n
 * ns = iv_ns )` called without iv_ns): that one is initial, and the builder
 * writes no prefix for an initial `ns`. */
const UNREAD_NS = Symbol('unread namespace');
function nsOfCall(raw, resolveExpr, offset) {
  if (raw === undefined) return null;
  if (resolveExpr.omitted?.(raw.trim())) return '';
  return nameOf(raw, resolveExpr, offset) ?? UNREAD_NS;
}

/* The `client->*_display( … )` call a document is handed to, or null. The
 * consumer must sit in the SAME statement as the stringify( ) - a stringify
 * parked in a variable first stays unattributed, as before. */
const DISPLAY_CALL = /client->\s*(view_display|nest_view_display|nest2_view_display|popup_display|popover_display)\s*\(/i;
export function consumerIn(statement) {
  const m = String(statement).match(DISPLAY_CALL);
  return m ? m[1].toLowerCase() : null;
}

/* Which VIEW SLOT each display call fills. The five slots are the whole set
 * (`z2ui5_if_client=>cs_view`) and the consuming call names one of them
 * exactly, so a document knows the slot it lands in without any sniffing.
 * `displayKind` cannot answer this - popup and popover are both `fragment`,
 * main/nest/nest2 are all `view` - and BIND_ELEMENT binds exactly ONE slot. */
const SLOT_BY_CONSUMER = {
  view_display: 'MAIN',
  nest_view_display: 'NEST',
  nest2_view_display: 'NEST2',
  popup_display: 'POPUP',
  popover_display: 'POPOVER',
};

/* The statement of a statementSpans( ) list that contains `at`. Statement
 * boundaries have to come from that splitter, not from the nearest `.`: the
 * dots in `sap.ui.core.mvc` sit inside the very chain being read, so a
 * backwards scan for a period lands in the middle of a namespace literal. */
function statementAt(stmts, at) {
  // binary search over the offset-sorted list: last statement with offset <= at
  let lo = 0, hi = stmts.length - 1, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (stmts[mid].offset <= at) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return best >= 0 ? stmts[best].text : '';
}

/* What the consuming call says about a document, for BOTH readers of it:
 *   - `displayKind` on the root, so the render gate loads the document the way
 *     the client will (XMLView.create vs Fragment.load) instead of guessing
 *     from the root tag - which fails a fragment rooted in a bare control, the
 *     very shape the rule below calls legitimate.
 *   - `display-root-mismatch`, the rule itself.
 * Shared because the two extractors used to disagree: only the handle-aware
 * one did this, so a linearly built class - the shape the rule documents as
 * its own example - was never judged at all. */
function noteDisplay(root, consumer, structure, at) {
  if (!consumer) return;
  const wantsFragment = consumer.startsWith('popup') || consumer.startsWith('popover');
  root.displayKind = wantsFragment ? 'fragment' : 'view';
  root.displaySlot = SLOT_BY_CONSUMER[consumer] ?? null;
  if (structure) runRule(displayRootMismatch, { root, consumer, wantsFragment, offset: at, report: (f) => structure.push(f) });
}


export function extractDocs(content, resolveExpr, notes, structure, d = dialectOf(content)) {
  const docs = [];
  let helperTokens = 0; // builder calls outside any factory chain
  /* The subset of those that BUILD something: a second `view->stringify( )`
   * after the first (the re-display in an `ELSEIF check_on_navigated( )`)
   * is outside a chain too, but it adds nothing to the view, so it does not
   * make the reconstruction incomplete. helperTokens keeps counting it - it
   * decides the render skip, and that is not this change's to move. */
  let unplacedTokens = 0;
  let stack = null;
  const stmts = statementSpans(content);
  const tokenRe = new RegExp(`${d.factory}\\(\\s*\\)|->\\s*${d.verbs}\\s*\\(`, 'gi');
  /* The builder calls are FOUND in the source with every literal blanked
   * (offset for offset), and read - their arguments - from `content`: a
   * `factory( )` or `->ele(` inside a string literal (an example quoted in
   * a text, a code snippet a sample shows) is no call. The handle-aware
   * replay reads statements and never saw them; this scanner did. */
  const code = blankLiterals(content);
  let m;
  while ((m = tokenRe.exec(code)) !== null) {
    if (!m[1]) {
      stack = [{ name: null, ns: null, attrs: [], children: [], offset: m.index }];
      continue;
    }
    if (!stack) {
      // `t->end( )` on a transaction manager is no builder call
      if (foreignReceiver(content, m.index, d)) continue;
      helperTokens++;
      if (d.kindOf(m[1]) !== 'stringify') unplacedTokens++;
      continue;
    }
    const verb = d.kindOf(m[1]);
    if (verb === 'shut') {
      applyToken('shut', '', stack, resolveExpr, notes, structure, m.index, d);
      continue;
    }
    if (verb === 'stringify') {
      // levels left open are harmless - render( ) walks the tree from its
      // root, so the XML closes either way; only note them
      if (stack.length > 1 && structure) {
        structure.push({ type: 'open-levels', depth: stack.length - 1, note: true });
      }
      noteDisplay(stack[0], consumerIn(statementAt(stmts, m.index)), structure, m.index);
      docs.push(stack[0]);
      stack = null;
      continue;
    }
    const open = content.indexOf('(', m.index + m[0].length - 1);
    const { body, end } = parenRegion(content, open);
    tokenRe.lastIndex = verb === 'att' ? end : tokenRe.lastIndex;
    applyToken(verb, body, stack, resolveExpr, notes, structure, m.index, d);
  }
  return { docs, helperTokens, unplacedTokens };
}

/* Process a chain of navigation calls against `stack` (mutates it). `base`
 * is the offset of the chain inside the class source, so the offsets
 * recorded on nodes and attributes stay file-absolute. */
function processChain(chain, stack, resolveExpr, notes, structure, base = null, d = dialectOf(chain)) {
  const tokenRe = new RegExp(`->\\s*${d.verbs}\\s*\\(`, 'gi');
  let m;
  while ((m = tokenRe.exec(chain)) !== null) {
    const verb = d.kindOf(m[1]);
    if (verb === 'stringify') continue;
    const at = base === null ? undefined : base + m.index;
    if (verb === 'shut') {
      applyToken('shut', '', stack, resolveExpr, notes, structure, at, d);
      continue;
    }
    const open = chain.indexOf('(', m.index + m[0].length - 1);
    const { body, end } = parenRegion(chain, open);
    if (verb === 'att') tokenRe.lastIndex = end;
    applyToken(verb, body, stack, resolveExpr, notes, structure, at, d);
  }
}

/* The parameter names of a signature, lower case: every word that blanks and
 * the word TYPE follow - what `/(\w+)\s+TYPE\b/gi` captured, read word by
 * word where that regex restarted inside every long word. A TYPE that ends
 * one match does not begin the next: `a TYPE TYPE i` names `a` alone. */
function typedNames(sig) {
  const names = [];
  let last = 0;
  for (const w of sig.matchAll(/\w+/g)) {
    if (w.index < last) continue;
    const end = w.index + w[0].length;
    const type = skipWs(sig, end);
    if (type === end || !ciAt(sig, type, 'type') || wordEnd(sig, type + 4) > type + 4) continue;
    names.push(w[0].toLowerCase());
    last = type + 4;
  }
  return names;
}

// Helper methods that build into a handle they are given. Two shapes:
//   RETURNING - takes a handle, returns one; the caller chains on further
//               (`result = io_x->ele( … )`), inlined as a chain
//   void      - takes a handle and fills it, returning nothing. The idiom of
//               every floorplan/renderer that splits rendering into steps a
//               subclass can redefine (render_toolbar( io_table = … )). Its
//               body is REPLAYED with the handle map seeded from the call, so
//               nested helper calls and local handles inside it work too
function parseHelpers(content, dialect) {
  const helpers = new Map();
  /* Every method body, read ONCE: a regex over the whole class per helper
   * (`METHOD <name>.` searched from the top each time) made a class of 2,000
   * helpers quadratic. The first METHOD of a name wins, as the search did;
   * the absolute offset of the body is kept, so a finding inside a replayed
   * helper still points at the line it actually came from. */
  const bodies = new Map();
  for (const mm of content.matchAll(/\bMETHOD\s+([\w~\/]+)\s*\.([\s\S]*?)\bENDMETHOD\b/gi)) {
    const key = mm[1].toLowerCase();
    if (!bodies.has(key)) bodies.set(key, { text: mm[2], base: mm.index + mm[0].length - 'ENDMETHOD'.length - mm[2].length });
  }
  const bodyOf = (name) => bodies.get(name) ?? null;

  /* The declarations, one METHODS statement at a time and one element of a
   * chained `METHODS: a …, b ….` at a time (statementSpans + topSplit, as
   * paramsOf reads them). The regex that stood here needed the keyword in
   * front of EVERY name, so a colon-chained helper was no helper; and its
   * lazy `IMPORTING[\s\S]*?RETURNING` ran across the period of one
   * declaration into the next, so a void method declared before a RETURNING
   * helper hid it. Names are folded to lower case throughout - a helper
   * declared as `METHODS Render_Toolbar` is called as `render_toolbar( )`. */
  const retRe = new RegExp(`^(\\w+)\\s+IMPORTING([\\s\\S]*?)\\s+RETURNING\\s+VALUE\\(\\s*(\\w+)\\s*\\)\\s+${dialect.handleType}(?:\\s+RAISING\\b[\\s\\S]*)?$`, 'i');
  /* a void helper may carry EXPORTING and CHANGING parameters besides the
   * handle - and the handle itself may be CHANGING (`add_footer( CHANGING
   * co_parent = content )`): what is read is that it takes one, IMPORTING or
   * CHANGING. A handle only EXPORTED is one the method hands out, not one it
   * fills, and no helper of this kind. */
  const voidRe = /^(\w+)\s+((?:IMPORTING|EXPORTING|CHANGING)\b[\s\S]*)$/i;
  const entryRe = new RegExp(`(\\w+)\\s+${dialect.handleType}\\b`, 'i');
  for (const stmt of statementSpans(content)) {
    const head = stmt.text.match(/^\s*(?:CLASS-)?METHODS\b\s*:?/i);
    if (!head) continue;
    for (const part of topSplit(stmt.text.slice(head[0].length), ',')) {
      const el = part.trim();
      let d;
      // RETURNING a handle - inlined as a chain, re-anchored to the argument.
      // The returning parameter is whatever the signature names it, not
      // `result` alone
      if ((d = el.match(retRe))) {
        const name = d[1].toLowerCase();
        if (helpers.has(name)) continue;
        const params = typedNames(d[2]);
        const body = bodyOf(name);
        if (!body) continue;
        const ret = d[3].toLowerCase();
        const resRe = new RegExp(`^\\s*${ret}\\s*=\\s*(\\w+)\\s*(->[\\s\\S]*)$`, 'i');
        const bodyStmts = statementSpans(body.text).filter((s) => s.text.trim());
        const resStmt = bodyStmts.find((s) => new RegExp(`^\\s*${ret}\\s*=`, 'i').test(s.text));
        if (!resStmt) continue;
        const rm = resStmt.text.match(resRe);
        if (!rm) continue;
        /* The one-statement body `result = io_x->chain` is inlined as text,
         * as it always was. Anything more - a row helper that opens a Label,
         * captures an HBox as its result and fills it in further statements
         * (abap2UI5's start app, `render_icon_row`) - used to be no helper
         * at all, so every call of it counted as a builder call outside any
         * chain and the whole class lost its render. It is REPLAYED instead,
         * like a void helper, and the handle the body leaves in the
         * returning parameter is what the call hands back. */
        if (bodyStmts.length === 1) {
          helpers.set(name, { kind: 'chain', entryParam: rm[1].toLowerCase(), bodyChain: rm[2], params });
        } else {
          const entry = d[2].match(entryRe);
          if (!entry) continue;
          helpers.set(name, { kind: 'ret', entryParam: entry[1].toLowerCase(), ret, body: body.text, bodyBase: body.base, params });
        }
        continue;
      }
      // void, taking a handle - the body is replayed against the passed handle
      if ((d = el.match(voidRe))) {
        const name = d[1].toLowerCase();
        if (helpers.has(name)) continue;
        const sig = d[2];
        if (/\bRETURNING\b/i.test(sig)) continue;
        const handing = sig.split(/\b(?=(?:IMPORTING|EXPORTING|CHANGING|RAISING|EXCEPTIONS)\b)/i)
          .filter((part) => /^(?:IMPORTING|CHANGING)\b/i.test(part)).join(' ');
        const entry = handing.match(entryRe);
        if (!entry) continue;
        const body = bodyOf(name);
        if (!body) continue;
        const params = typedNames(sig);
        helpers.set(name, { kind: 'void', entryParam: entry[1].toLowerCase(), body: body.text, bodyBase: body.base, params });
      }
    }
  }
  return helpers;
}

export function extractDocsWithHelpers(content, resolveExpr, notes, structure, d = dialectOf(content), foreign = null) {
  const helpers = parseHelpers(content, d);
  /* the class's own name: `zcl_me=>render( page )` calls the class's own
   * static helper, the way `render( page )` does */
  const ownName = content.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)/i)?.[1].toLowerCase() ?? null;
  const ctx = { helpers, resolveExpr, notes, structure, docs: [], helperTokens: 0, depth: 0, d, foreign, ownName };
  // EVERY method that opens a factory, each with its own handle map: a class
  // may well build a second view (a popup fragment) in a method of its own.
  // The name pattern allows `~` and `/` - an app that builds its view straight
  // in z2ui5_if_app~main is the most ordinary case there is.
  const methodRe = /\bMETHOD\s+([\w~\/]+)\s*\.([\s\S]*?)\bENDMETHOD\b/gi;
  let mm;
  let seen = 0;
  // a factory helper of another class of the run opens a view as well
  const opens = [d.factory, foreign?.calls?.factory?.source, foreign?.calls?.root?.source].filter(Boolean);
  const factoryRe = new RegExp(opens.join('|'), 'i');
  /* Handles the class holds in ATTRIBUTES (`DATA mo_page TYPE REF TO
   * z2ui5_cl_ui5_view_builder` in the definition): a factory method may leave
   * one there (`mo_page = page.`), and another method build on it and
   * stringify it. What each factory method leaves in such an attribute is
   * kept for the pass below. */
  const attrHandles = attributeHandles(content, d);
  const held = new Map();
  while ((mm = methodRe.exec(content)) !== null) {
    if (!factoryRe.test(mm[2])) continue;
    seen++;
    const bodyBase = mm.index + mm[0].indexOf(mm[2]);
    const handles = new Map();
    runStatements(mm[2], bodyBase, handles, ctx);
    for (const name of attrHandles) if (handles.has(name)) held.set(name, handles.get(name));
  }
  if (!seen) return { docs: [], helperTokens: 1 };
  /* The methods that open no factory but build on, or stringify, a handle a
   * factory method left in an attribute are replayed against it - the view
   * built in `view_display( )` and handed over in `render( )`. Only where the
   * handle stays inside the class's own builder calls: the moment the
   * attribute is handed to anything else (a field symbol a sub-app created
   * BY NAME builds into, an argument of a call the replay does not enter),
   * what lands in the view depends on code this source does not show, and
   * that method's builder calls keep counting as calls outside any chain -
   * the render skip below, not a picture of half a view. */
  if (held.size) {
    methodRe.lastIndex = 0;
    while ((mm = methodRe.exec(content)) !== null) {
      if (factoryRe.test(mm[2]) || helpers.has(mm[1].toLowerCase())) continue;
      const used = [...held.keys()].filter((n) => mentionsHandle(mm[2], n));
      if (!used.length) continue;
      if (used.some((n) => handleEscapes(mm[2], n, d))) continue;
      const bodyBase = mm.index + mm[0].indexOf(mm[2]);
      runStatements(mm[2], bodyBase, new Map(used.map((n) => [n, held.get(n)])), ctx);
    }
  }
  /* Nothing came out, and builder calls stand in methods the replay never
   * entered: the factory opened in one method, its handle stored in an
   * attribute (`mo_main_page = page.`) and built on or stringified in
   * another (`mo_main_page->stringify( )`) - the host shape of the
   * nested-view samples, where a sub-app created BY NAME builds into the
   * page in between. Which document that is depends on the call order at
   * runtime, so it is not statically reconstructable, and those calls are
   * counted as what they are - builder calls outside any chain the replay
   * can follow - instead of the run reporting "no view reconstructed".
   * Only where nothing came out: a class that does yield a document keeps
   * its render. */
  if (!ctx.docs.length && !ctx.helperTokens) {
    const verbRe = new RegExp(`->\\s*${d.verbs}\\s*\\(`, 'gi');
    methodRe.lastIndex = 0;
    while ((mm = methodRe.exec(content)) !== null) {
      if (factoryRe.test(mm[2]) || helpers.has(mm[1].toLowerCase())) continue;
      const bodyBase = mm.index + mm[0].indexOf(mm[2]);
      ctx.helperTokens += [...mm[2].matchAll(verbRe)].filter((v) => !foreignReceiver(content, bodyBase + v.index, d)).length;
      // a stringify helper of another class handing over such a document
      if (foreign?.calls?.stringifyHead) ctx.helperTokens += [...mm[2].matchAll(new RegExp(foreign.calls.stringifyHead.source, 'gi'))].length;
    }
  }
  return { docs: ctx.docs, helperTokens: ctx.helperTokens };
}

/* The builder handles a class declares as ATTRIBUTES (DATA or CLASS-DATA
 * of a class definition, chained or not), lower case - the attributes of
 * the shared model (lib/abap-model.mjs), whose type is the one written,
 * folded and joined by single blanks. */
function attributeHandles(content, d) {
  const handleType = new RegExp(`^${d.handleType}$`, 'i');
  const names = new Set();
  for (const a of abapModel(content).attributes) {
    if ((a.kind === 'data' || a.kind === 'class-data') && handleType.test(`type ${a.type}`)) names.add(a.name);
  }
  return names;
}

/* The tokens of a method body, from the statements of the shared model. */
const bodyTokens = (body) => statementSpans(body).flatMap((st) => st.tokens);

/* Whether `body` names the handle `name` at all: a word of its own, not a
 * component (`ls_x-name`) or a field symbol (`<name>`). */
function mentionsHandle(body, name) {
  const n = name.toUpperCase();
  return bodyTokens(body).some((t) => t.kind === 'word' && t.upper === n);
}

/* Whether `body` hands the handle `name` to anything but its own builder
 * calls: every mention has to be `name->verb(` or `name->stringify(`, with or
 * without `me->`. */
function handleEscapes(body, name, d) {
  const t = bodyTokens(body);
  /* a DYNAMIC call in the same method - `CALL METHOD mo_app->(\`MAIN\`)`,
   * `obj->(name)( )` - runs code this source does not show while the handle
   * is live; a sub-app created by name builds into the host's page exactly
   * there (sample 338) */
  for (let k = 0; k + 1 < t.length; k++) {
    if ((isOp(t[k], '->') || isOp(t[k], '=>')) && isOp(t[k + 1], '(')) return true;
    if (t[k].upper === 'CALL' && t[k + 1].upper === 'METHOD' && isOp(t[k + 2], '(')) return true;
  }
  const n = name.toUpperCase();
  const verb = new RegExp(`^(?:${d.verbs.slice(1, -1)}|stringify)$`, 'i');
  for (let k = 0; k < t.length; k++) {
    if (t[k].kind !== 'word' || t[k].upper !== n) continue;
    if (!(isOp(t[k + 1], '->') && t[k + 2]?.kind === 'word' && verb.test(t[k + 2].text) && isOp(t[k + 3], '('))) return true;
  }
  return false;
}

/* Replay one method body statement by statement against `handles`
 * (var -> stack of node refs, root..cursor). Called recursively for the body
 * of a void helper, with the map seeded from the call's arguments. */
function runStatements(text, bodyBase, handles, ctx) {
  const { resolveExpr, notes, structure, d } = ctx;
  const docs = ctx.docs;
  /* The target of an assignment is read from the statement's tokens
   * (assignmentHead( )); these read the value behind its `=`. A handle may
   * be an attribute written with `me->` (OWN). */
  const factoryValue = new RegExp(`^\\s*${d.factory}\\(\\s*\\)\\s*(->[\\s\\S]*)?$`, 'i');
  const handleChain = new RegExp(`^${OWN}(\\w+)\\s*(->\\s*(?:${d.verbs.slice(1, -1)})\\b[\\s\\S]*)$`, 'i');
  const captureValue = new RegExp(`^\\s*${OWN}(\\w+)\\s*(->[\\s\\S]*)$`, 'i');
  const copyValue = new RegExp(`^\\s*${OWN}(\\w+)\\s*$`, 'i');
  /* how a call of the class's own method is written: bare, through `me->`,
   * or - a static one - through the class's own name */
  const SELF = `(?:me\\s*->\\s*${ctx.ownName ? `|${ctx.ownName}\\s*=>\\s*` : ''})?`;
  const helperCall = new RegExp(`^${SELF}(\\w+)\\s*\\(`, 'i');
  const helperValue = new RegExp(`^\\s*${SELF}(\\w+)\\s*\\(`, 'i');
  // `CALL METHOD [me->|cls=>]helper [EXPORTING … | ( … )]`
  const callMethod = new RegExp(`^CALL\\s+METHOD\\s+${SELF}(\\w+)(?![\\w>-])\\s*([\\s\\S]*)$`, 'i');
  const foreignValue = new RegExp(`^\\s*([\\w/]+)\\s*=>\\s*(\\w+)\\s*\\(`, 'i');
  const foreignFactoryValue = new RegExp(`^\\s*([\\w/]+)\\s*=>\\s*(\\w+)\\s*\\(\\s*\\)\\s*(->[\\s\\S]*)?$`, 'i');
  // `handle->`: the handle a statement (or the value of an assignment) builds on
  const lostValue = /^\s*(?:me->)?(\w+)\s*->/i;
  // handle names are ABAP identifiers: `DATA(View)` and `view->ele( )` name one
  const lc = (s) => s.toLowerCase();
  /* IF / CASE nesting. The replay runs every branch, so children added to a
   * held container in two exclusive branches all land in it: an edit-mode
   * and a display-mode row template come out as one template with both sets
   * of cells. Such a container is marked `branched`, so a rule that COUNTS
   * children can stand down instead of reporting the sum of the branches. */
  let branchDepth = 0;
  const armBase = ARMS.length;
  /* A handle assigned in two arms of one IF / CASE at two different places
   * of the tree - `IF help. lo_input = lo_box->ele( \`Input\` ). ELSE.
   * lo_input = node->tag( \`Input\` ). ENDIF.`, the cursor inside the new
   * Input in one arm and on its container in the other - is a different
   * handle after the branch depending on which arm ran. The replay runs
   * both, so the last one won, and what the class builds on it afterwards
   * landed where only the other arm puts it (a `layoutData` in a
   * SimpleForm, abap2UI5-addons/abap-cloud-gui's selection screen). Such a
   * handle is dropped after the branch, and what is built on it later is
   * counted as a builder call the replay cannot place (`helperTokens`): the
   * render is skipped, nothing is guessed. Two arms that leave it at the
   * same place (`lo = page->ele( \`A\` )` / `lo = page->ele( \`B\` )`, the
   * same parent and depth) keep the last one, as before. */
  const frames = []; // per open IF / CASE: { arm, assigned: Map(handle -> Map(arm -> stack)) }
  const lost = new Set();
  // the statement an unread note without an offset of its own is placed at
  // (noteUnread); restored on the way out, for the rest of the caller's statement
  const sites = unreadState(notes);
  const outerSite = sites.site;
  const assign = (name, stack) => {
    handles.set(name, stack);
    lost.delete(name);
    const top = frames[frames.length - 1];
    if (!top) return;
    if (!top.assigned.has(name)) top.assigned.set(name, new Map());
    top.assigned.get(name).set(top.arm, stack);
  };
  const samePlace = (a, b) => a.length === b.length && (a.length < 2 ? a[0] === b[0] : a[a.length - 2] === b[b.length - 2]);
  const closeFrame = () => {
    const frame = frames.pop();
    for (const [name, byArm] of frame.assigned) {
      const stacks = [...byArm.values()];
      if (stacks.length > 1 && stacks.some((st) => !samePlace(st, stacks[0]))) {
        handles.delete(name);
        lost.add(name);
      } else if (handles.has(name) && frames.length) assign(name, handles.get(name));
    }
  };
  for (const stmt of statementSpans(text)) {
    const s = stmt.text.trim();
    if (!s) continue;
    const branch = branchKeyword(stmt.tokens);
    if (branch === 'IF' || branch === 'CASE') {
      branchDepth++;
      ARMS.push([++armSeq, branch === 'IF' ? 0 : -1]);
      frames.push({ arm: branch === 'IF' ? 0 : -1, assigned: new Map() });
    } else if (branch === 'ENDIF' || branch === 'ENDCASE') {
      branchDepth = Math.max(0, branchDepth - 1);
      if (ARMS.length > armBase) ARMS.pop();
      if (frames.length) closeFrame();
    } else if (branch === 'ELSEIF' || branch === 'ELSE' || branch === 'WHEN') {
      if (ARMS.length > armBase) ARMS[ARMS.length - 1][1]++;
      if (frames.length) frames[frames.length - 1].arm++;
    }
    // offset of the trimmed statement in the file; a chain group always runs
    // to the end of the statement, so its start is simply the tail position
    const at = bodyBase === null
      ? null
      : bodyBase + stmt.offset + (stmt.text.length - stmt.text.trimStart().length);
    const tail = (group) => (at === null ? null : at + s.length - group.length);
    if (at !== null && !sites.pinned) sites.site = at;
    /* the assignment target, and where its value starts in `s` - `value` is
     * the whole statement when it assigns nothing */
    const head = assignmentHead(stmt.tokens);
    const sBase = stmt.offset + (stmt.text.length - stmt.text.trimStart().length);
    const valueAt = head ? head.eq.end - sBase : 0;
    const value = s.slice(valueAt);
    const target = head && !head.concat ? head : null;
    let m;
    /* DATA(v) = zcl_views=>factory_view( ) [ ->chain ] - a factory helper of
     * another class of the run (builderHelpersOf( )): its literal chain is
     * replayed as this class's root, without positions of its own - the
     * root sits at the call - and the rest of the statement on top. */
    if (ctx.foreign?.calls?.factory && target && (m = value.match(foreignFactoryValue))) {
      const key = `${lc(m[1])}=>${lc(m[2])}`;
      const helper = ctx.foreign.helpers.get(key) ?? [...ctx.foreign.helpers].find(([k]) => k.replace(/\s/g, '') === key)?.[1];
      if (helper?.kind === 'factory') {
        const stack = [{ name: null, ns: null, attrs: [], children: [], offset: at }];
        if (helper.chain) processChain(helper.chain, stack, resolveExpr, notes, [], null, d);
        if (m[3]) processChain(m[3], stack, resolveExpr, notes, structure, tail(m[3]), d);
        assign(lc(target.name), stack);
        continue;
      }
    }
    /* [DATA(v) =] zcl_views=>build_page( … ) [ ->chain ] - a helper of
     * another class whose BODY is replayed here (builderHelpersOf( ),
     * `def`): a root helper opens a view, a handle helper builds into the
     * handle the call passes. One level: what such a body calls of a THIRD
     * class, or of its own class through `class=>`, is not entered. */
    const foreignAt = target ? valueAt : 0;
    if (ctx.foreign?.calls?.replay && (head ? target : true) && (m = s.slice(foreignAt).match(foreignValue))) {
      const h = ctx.foreign.helpers.get(`${lc(m[1])}=>${lc(m[2])}`);
      if (h?.def && h.kind !== 'factory' && h.kind !== 'stringify') {
        const { body: argBody, end } = parenRegion(s, foreignAt + m[0].length - 1);
        const stack = callForeign(lc(m[1]), lc(m[2]), h.def, (argBody ?? '').replace(/^\s*EXPORTING\b/i, ''), handles, ctx);
        if (target && stack) {
          const cont = s.slice(end + 1);
          if (cont.trim()) processChain(cont, stack, resolveExpr, notes, structure, null, d);
          assign(lc(target.name), stack);
        }
        continue;
      }
    }
    /* A chain that ENDS in stringify( ), written in the statement that hands
     * the document over: `client->popup_display( <builder>=>factory( )->ele( …
     * )->stringify( ) )`, `DATA(xml) = <builder>=>factory( )->…->stringify( )`
     * or `view_display( page->tag( … )->stringify( ) )`. */
    const handed = handedChain(s, handles, d);
    if (handed) {
      const stack = handed.handle === null
        ? [{ name: null, ns: null, attrs: [], children: [], offset: at === null ? null : at + handed.start }]
        : handles.get(handed.handle).slice();
      if (branchDepth > 0 && handed.handle !== null && stack.length) stack[stack.length - 1].branched = true;
      processChain(handed.chain, stack, resolveExpr, notes, structure, at === null ? null : at + handed.from, d);
      if (stack.length > 1 && structure) {
        structure.push({ type: 'open-levels', depth: stack.length - 1, note: true });
      }
      if (!docs.includes(stack[0])) docs.push(stack[0]);
      noteDisplay(stack[0], consumerIn(s), structure, at);
      continue;
    }
    // DATA(v) = <builder>=>factory( ) [ ->chain ]
    if (target && (m = value.match(factoryValue))) {
      const stack = [{ name: null, ns: null, attrs: [], children: [], offset: at }];
      if (m[1]) processChain(m[1], stack, resolveExpr, notes, structure, tail(m[1]), d);
      assign(lc(target.name), stack);
      continue;
    }
    // DATA(v) = <handleVar>->chain   (capture a handle mid-chain). Not
    // `result = view->stringify( )`: that hands the document over (below) -
    // read as a capture, a method that returns its view as a string (a
    // component's stringify( ), abap2UI5-addons/abap-cloud-gui's selection
    // screen) reconstructed no view at all.
    if (target && (m = value.match(captureValue)) && handles.has(lc(m[1])) && !/^->\s*stringify\s*\(/i.test(m[2])) {
      const stack = handles.get(lc(m[1])).slice();
      processChain(m[2], stack, resolveExpr, notes, structure, tail(m[2]), d);
      assign(lc(target.name), stack);
      continue;
    }
    /* zcl_views=>stringify( page ) - a stringify helper of another class of
     * the run hands the document over like page->stringify( ) does */
    if (ctx.foreign?.calls?.stringify && (m = s.match(ctx.foreign.calls.stringify)) && handles.has(lc(m[2]))) {
      const stack = handles.get(lc(m[2]));
      const key = lc(m[1]).replace(/\s/g, '');
      if (ctx.foreign.helpers.get(key)?.rewrites) stack[0].helperRewrites = true;
      if (stack.length > 1 && structure) {
        structure.push({ type: 'open-levels', depth: stack.length - 1, note: true });
      }
      const root = stack[0];
      if (!docs.includes(root)) docs.push(root);
      noteDisplay(root, consumerIn(s), structure, at);
      continue;
    }
    // <var>->stringify( )  -> emit the doc. Any consumer counts, not just
    // view_display: a popup/popover/nested view is handed over by its own
    // *_display method, and a class may also stringify into a variable first.
    if ((m = s.match(/(\w+)\s*->\s*stringify\s*\(/i)) && handles.has(lc(m[1]))) {
      const stack = handles.get(lc(m[1]));
      if (stack.length > 1 && structure) {
        structure.push({ type: 'open-levels', depth: stack.length - 1, note: true });
      }
      const root = stack[0];
      if (!docs.includes(root)) docs.push(root);
      noteDisplay(root, consumerIn(s), structure, at);   // s IS the statement here
      continue;
    }
    // v = <handleVar>   (a handle copied, typically into an attribute that
    // another method builds on - see attributeHandles)
    if (target && !target.inline && (m = value.match(copyValue)) && handles.has(lc(m[1]))) {
      assign(lc(target.name), handles.get(lc(m[1])).slice());
      continue;
    }
    // <handleVar>->chain        (continue from a handle without capturing)
    // Anchored on a COPY of that handle's stack: the statement moves its own
    // cursor, the handle keeps pointing where it did. Without this the
    // statement is either dropped or - in the linear scanner - applied to
    // whatever cursor the previous statement left behind, which silently
    // reparents everything that follows (a Table's columns landing inside its
    // headerToolbar). This is the idiom of every generic renderer: hold the
    // container, fill it from a LOOP.
    if ((m = s.match(handleChain)) && handles.has(lc(m[1]))) {
      const held = handles.get(lc(m[1]));
      if (branchDepth > 0 && held.length) held[held.length - 1].branched = true;
      processChain(m[2], held.slice(), resolveExpr, notes, structure, tail(m[2]), d);
      continue;
    }
    // <helper>( args )[->chain]   the helper builds into the handle it is given
    if ((m = s.match(helperCall)) && ctx.helpers.has(lc(m[1]))) {
      const open = m[0].length - 1;
      const { body: argBody, end } = parenRegion(s, open);
      const stack = callHelper(lc(m[1]), argBody, at, handles, ctx);
      const cont = s.slice(end + 1);
      if (stack && cont.trim()) processChain(cont, stack, resolveExpr, notes, structure, at === null ? null : at + end + 1, d);
      continue;
    }
    /* CALL METHOD helper EXPORTING io_parent = page. - the same call in the
     * older spelling, its arguments after the name or in parentheses; a
     * RECEIVING parameter takes the handle a RETURNING helper hands back */
    if ((m = s.match(callMethod)) && ctx.helpers.has(lc(m[1]))) {
      let argBody = m[2].trim();
      if (argBody.startsWith('(')) argBody = parenRegion(argBody, 0).body ?? '';
      const h = ctx.helpers.get(lc(m[1]));
      const stack = callHelper(lc(m[1]), argBody, at, handles, ctx);
      const into = h.ret ? parseNamedArgs(withoutCallKeywords(argBody))[h.ret]?.trim() : null;
      if (stack && into && /^(?:me->)?\w+$/i.test(into)) assign(lc(into.replace(/^me->/i, '')), stack);
      continue;
    }
    // DATA(v) = <helper>( args )[->chain]   capture the handle a RETURNING helper hands back
    if (target && (m = value.match(helperValue)) && ctx.helpers.has(lc(m[1])) && ctx.helpers.get(lc(m[1])).kind !== 'void') {
      const open = valueAt + m[0].length - 1;
      const { body: argBody, end } = parenRegion(s, open);
      const stack = callHelper(lc(m[1]), argBody, at === null ? null : at, handles, ctx);
      if (!stack) continue;
      const cont = s.slice(end + 1);
      if (cont.trim()) processChain(cont, stack, resolveExpr, notes, structure, at === null ? null : at + end + 1, d);
      assign(lc(target.name), stack);
      continue;
    }
    // a statement on a handle the branch above left ambiguous: not placed
    if (lost.size && (m = (target ? value : s).match(lostValue)) && lost.has(lc(m[1]))) {
      ctx.helperTokens++;
      const into = target?.name;
      if (into) { handles.delete(lc(into)); lost.add(lc(into)); }
      continue;
    }
    /* A held handle handed to a static method of ANOTHER class the replay
     * does not enter (`zcl_views=>build_table( i_xml = vbox … )`) - only
     * in a class that uses such helpers at all (ctx.foreign): what that
     * method adds to the view is not seen here, so the document is
     * incomplete - counted like any builder call outside a chain, which
     * skips the render and stands the whole-view rules down. */
    /* a stringify helper handed something this replay holds no handle for -
     * another method's return value, an attribute sub-apps build into: a
     * document is handed over that is not reconstructed here */
    if (ctx.foreign?.calls?.stringifyHead?.test(s)) {
      ctx.helperTokens++;
      continue;
    }
    /* …and the same for ANY call this replay does not enter: a method of
     * this class called in a shape the helper reading above does not know,
     * a method whose signature is no helper's, an object's method, a NEW.
     * What it does with the handle is not seen, so the document is
     * incomplete. Read before 2026-11 only for another class's static
     * method (ctx.foreign), and `me->add_form( content ).`, `CALL METHOD
     * add_form EXPORTING …` and a CHANGING helper left `<content/>` empty
     * with nothing counted - a typo inside the helper passed unseen. */
    if (handles.size && passesHandle(s, handles)) {
      ctx.helperTokens++;
      continue;
    }
    // any other statement (local DATA, model calls) is not builder-relevant
  }
  ARMS.length = armBase;
  sites.site = outerSite;
}

/* The builder chain in statement `s` that ends in `->stringify( )`:
 * `{ handle, start, from, chain }` - the held handle it is written on, or null
 * where it opens with the factory( ) itself; `start` where that head stands,
 * `from` where the calls behind it do. Null when there is none, and for a bare
 * `handle->stringify( )`, which builds nothing. The head is FOUND in the
 * source with its literals blanked, the calls are walked with their
 * parentheses, so a chain nested in an argument is not taken for its end. */
function handedChain(s, handles, d) {
  if (!/->\s*stringify\s*\(/i.test(s)) return null;
  const code = blankLiterals(s);
  const heads = new RegExp(`(${d.factory})\\(\\s*\\)|(?<![\\w>~-])(?:me->)?(\\w+)(?=\\s*->)`, 'gi');
  const call = /->\s*(\w+)\s*\(/y;
  let m;
  while ((m = heads.exec(code)) !== null) {
    const handle = m[1] ? null : m[2].toLowerCase();
    if (handle !== null && !handles.has(handle)) continue;
    const from = m.index + m[0].length;
    call.lastIndex = skipWs(code, from);
    const first = call.lastIndex;
    let c;
    while ((c = call.exec(code)) !== null) {
      if (c[1].toLowerCase() === 'stringify') {
        if (handle !== null && c.index === first) break;
        return { handle, start: m.index, from, chain: s.slice(from, c.index) };
      }
      call.lastIndex = skipWs(code, parenRegion(s, call.lastIndex - 1).end + 1);
    }
  }
  return null;
}

/* Whether statement `s` hands one of the held `handles` to a call as an
 * argument - `name( handle )`, `obj->m( io = handle )`, `cls=>m( handle )`,
 * `NEW zcl_x( handle )`, `CALL METHOD m EXPORTING io = handle` - rather than
 * building on it (`handle->ele( )`) or naming a parameter after it. */
function passesHandle(s, handles) {
  const code = blankLiterals(s);
  const names = [...handles.keys()].map((h) => h.replace(/[^\w]/g, ''));
  if (!names.length) return false;
  const bare = new RegExp(`(?:^|[\\s(=])(?:me->)?(?:${names.join('|')})(?![\\w-]|\\s*->|\\s*=(?![=>]))`, 'gi');
  const starts = [...code.matchAll(bare)].map((h) => h.index + (/^[\s(=]/.test(h[0]) ? 1 : 0));
  if (!starts.length) return false;
  const head = /^CALL\s+METHOD\s+\S+?(?=[\s(]|$)/i.exec(code);
  if (head && starts.some((at) => at >= head[0].length)) return true;
  /* inside the parentheses of a CALL - a paren a word stands before - read
   * in one pass: a paren region per call rescans a nested statement */
  const open = [];
  let calls = 0;
  let k = 0;
  for (let i = 0; i < code.length && k < starts.length; i++) {
    if (starts[k] === i) {
      if (calls > 0) return true;
      k++;
    }
    if (code[i] === '(') {
      const call = /\w\s*$/.test(code.slice(Math.max(0, i - 64), i));
      open.push(call);
      if (call) calls++;
    } else if (code[i] === ')' && open.pop()) calls--;
  }
  return false;
}

/* Whether the call at `at` (the offset of its `->`) is made on a variable
 * that is NOT a builder handle: one declared `TYPE REF TO` some other class,
 * or declared inline from an expression that names no builder at all. The
 * builder's verbs are short common words - `end( )`, `a( )` - and
 * `t->end( )` on a transaction (abap2UI5-addons/sql-console) counted as a
 * builder call outside any chain, which skipped the render of a class whose
 * one view reconstructs whole. A receiver this source cannot place (a
 * parameter typed generically, a chain continuation) is NOT foreign: the
 * old count stands for it. */
let foreignCache = { content: null, code: null, byName: new Map() };
function foreignReceiver(content, at, d) {
  const before = content.slice(Math.max(0, at - 80), at);
  const r = before.match(/(?:\bme->)?\b(\w+)\s*$/i);
  if (!r || /^me$/i.test(r[1])) return false;
  const name = r[1].toLowerCase();
  // read once per source and name: this runs for every builder call outside
  // a chain, and a scan of the whole class each time is quadratic
  if (foreignCache.content !== content) foreignCache = { content, code: blankLiterals(content), byName: new Map() };
  if (foreignCache.byName.has(name)) return foreignCache.byName.get(name);
  const { code } = foreignCache;
  let foreign = false;
  const decls = [...code.matchAll(new RegExp(`\\b${name}\\s+TYPE\\s+REF\\s+TO\\s+([\\w=>~\\/]+)`, 'gi'))];
  if (decls.length) {
    /* `TYPE REF TO object` is generic - a builder handle passed as one is
     * still a builder (test/fixtures/unplacedns.clas.abap) */
    const builder = new RegExp(d.handleType, 'i');
    foreign = decls.every((m) => !builder.test(m[0]) && !/^object$/i.test(m[1]));
  } else {
    const rhs = [...code.matchAll(new RegExp(`\\b(?:DATA|FINAL)\\(\\s*${name}\\s*\\)\\s*=([^.]*)`, 'gi'))].map((m) => m[1]);
    const builderish = new RegExp(`${d.factory}|->\\s*${d.verbs}\\s*\\(|view_builder`, 'i');
    /* only an SAP standard class or a NEW of a class: a factory of some
     * `zcl_` class may well hand back a builder */
    foreign = rhs.length > 0 && rhs.every((x) => !builderish.test(x) && /^\s*(?:NEW\s+\w|(?:cl|if)_\w+=>)/i.test(x));
  }
  foreignCache.byName.set(name, foreign);
  return foreign;
}

/* One call of a helper the class declares, against the replay's handles.
 * Returns the handle stack the call hands back - the argument's own stack
 * moved on by a one-statement RETURNING body, the returning parameter's
 * stack after a replayed one - or null for a void helper and for a call the
 * replay cannot follow (its handle argument is not a known handle, or the
 * recursion bound is reached), which counts as builder calls outside any
 * chain, as it always did. */
/* Replay a static helper of ANOTHER class of the run (`def` from
 * builderHelpersOf( )) for a call in this one: its own helpers are what bare
 * calls in its body reach, its parameters other than handles resolve to
 * nothing (no value of THIS class stands in for them), and no further class
 * is entered from inside it. */
function callForeign(cls, name, def, argBody, handles, ctx) {
  if (ctx.foreignDepth) { ctx.helperTokens++; return null; }
  const saved = { helpers: ctx.helpers, resolveExpr: ctx.resolveExpr };
  const theirs = ctx.foreign.helpers.classes?.get(cls);
  const own = new Map(theirs?.helpers ?? []);
  own.set(name, def);
  ctx.helpers = own;
  /* a name in the body is THAT class's: resolved against its source (its
   * constants and literal seeds), never against the caller's attributes; a
   * binding found there adds nothing to the caller's model; and the
   * per-call binding of parameters (inHelperCall) is left out - the
   * arguments are the caller's text */
  ctx.foreignResolvers ??= new Map();
  if (!ctx.foreignResolvers.has(cls)) ctx.foreignResolvers.set(cls, makeResolver(theirs?.content ?? '', new Set(), ctx.notes));
  ctx.resolveExpr = new Proxy(ctx.foreignResolvers.get(cls), { get: (t, p) => (p === 'inHelperCall' ? undefined : t[p]) });
  ctx.foreignDepth = 1;
  // an offset read in there is one into THAT class: notes stay at the call
  const sites = unreadState(ctx.notes);
  sites.pinned++;
  try {
    return callHelper(name, argBody, null, handles, ctx);
  } finally {
    ctx.helpers = saved.helpers;
    ctx.resolveExpr = saved.resolveExpr;
    ctx.foreignDepth = 0;
    sites.pinned--;
  }
}

function callHelper(name, argBody, at, handles, ctx) {
  const { resolveExpr, notes, structure, d } = ctx;
  const lc = (s) => s.toLowerCase();
  const h = ctx.helpers.get(name);
  /* a helper that takes no handle and returns one (builderHelpersOf's
   * `root`, only ever another class's): its body opens the view */
  if (h.kind === 'root') {
    if (ctx.depth >= 8) { ctx.helperTokens++; return null; }
    const inner = new Map();
    ctx.depth++;
    runStatements(h.body, null, inner, ctx);
    ctx.depth--;
    const result = inner.get(h.ret);
    if (!result) { ctx.helperTokens++; return null; }
    return result.slice();
  }
  argBody = withoutCallKeywords(argBody ?? '');
  const args = parseNamedArgs(argBody);
  // named argument, or a lone positional one
  const entryVar = lc((args[h.entryParam] ?? (/^\s*\w+\s*$/.test(argBody) ? argBody : '')).trim());
  if (!handles.has(entryVar)) { ctx.helperTokens++; return null; }

  if (h.kind === 'void' || h.kind === 'ret') {
    // replay the body against the passed handle. Recursion is bounded:
    // a renderer that calls itself (a tree of sections) would otherwise
    // never terminate here
    if (ctx.depth >= 8) { ctx.helperTokens++; return null; }
    const inner = new Map([[h.entryParam, handles.get(entryVar).slice()]]);
    // pass through any other builder handle the call forwards
    for (const p of h.params) {
      const v = lc((args[p] || '').trim());
      if (p !== h.entryParam && handles.has(v)) inner.set(p, handles.get(v).slice());
    }
    ctx.depth++;
    // the helper's parameters are the values THIS call passes
    const replay = () => runStatements(h.body, h.bodyBase, inner, ctx);
    if (resolveExpr.inHelperCall) resolveExpr.inHelperCall(name, args, at, replay);
    else replay();
    ctx.depth--;
    if (h.kind === 'void') return null;
    const result = inner.get(h.ret);
    if (!result) { ctx.helperTokens++; return null; }
    return result.slice();
  }

  const stack = handles.get(entryVar).slice();
  /* The parameters are substituted in CODE only: a parameter named
   * `text` used to be replaced inside the literal `` `text` `` as well,
   * and `n = \`text\`` became `n = \`\`Save\`\``, which parses as no
   * attribute at all. The literal mask (blankLiterals, offsets kept)
   * says where code is; an argument NAME in front of `=` is not the
   * parameter either. Replaced from the end, so the offsets hold. */
  let hchain = h.bodyChain;
  for (const p of h.params) {
    if (p === h.entryParam) continue;
    const code = codeOnly(hchain);
    if (args[p] === undefined) {
      // a parameter the call leaves out: its DEFAULT, or - as a namespace - none
      const left = resolveExpr.defaultOf?.(name, p) ?? '``';
      const ns = [...code.matchAll(new RegExp(`(\\bns\\s*=\\s*)${p}\\b(?![\\w-])`, 'gi'))];
      for (let i = ns.length - 1; i >= 0; i--) {
        const from = ns[i].index + ns[i][1].length;
        hchain = hchain.slice(0, from) + left + hchain.slice(from + p.length);
      }
      continue;
    }
    const hits = [...code.matchAll(new RegExp('\\b' + p + '\\b(?!\\s*=(?![=>]))', 'gi'))];
    for (let i = hits.length - 1; i >= 0; i--) {
      hchain = hchain.slice(0, hits[i].index) + args[p] + hchain.slice(hits[i].index + p.length);
    }
  }
  // the helper body is textually inlined with its parameters substituted,
  // so nothing in it maps back to a position: pass no base rather than a
  // plausible-looking wrong one, and let the finding stay position-less
  processChain(hchain, stack, resolveExpr, notes, structure, null, d);
  return stack;
}

/* `text` with the CONTENT of every literal blanked, offsets kept - like
 * blankLiterals (abap.mjs), except that the embedded expressions of a string
 * template (`|text: { text }|`) stay: they are code, and a helper parameter
 * written there is substituted like one written anywhere else. A literal
 * inside such an expression is blanked in turn. */
function codeOnly(text) {
  const out = text.split('');
  const blank = (from, to) => { for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '`' || c === "'") {
      const end = skipLiteral(text, i);
      blank(i + 1, end - 1);
      i = end;
      continue;
    }
    if (c === '|') {
      let j = i + 1;
      while (j < text.length && text[j] !== '|' && text[j] !== '\n') {
        if (text[j] === '\\') { blank(j, j + 2); j += 2; continue; }
        if (text[j] === '{') {
          // the expression: kept as code, its own literals blanked, up to the matching brace
          let depth = 1;
          let k = j + 1;
          while (k < text.length && depth) {
            const e = text[k];
            if (e === '`' || e === "'") { const end = skipLiteral(text, k); blank(k + 1, end - 1); k = end; continue; }
            if (e === '{') depth++;
            else if (e === '}') depth--;
            k++;
          }
          j = k;
          continue;
        }
        out[j] = ' ';
        j++;
      }
      i = j + 1;
      continue;
    }
    i++;
  }
  return out.join('');
}

/* A builder chain whose every argument is a literal or a parameter name of
 * the builder verbs (`n =`, `v =`, `ns =`, `t =`, `b =`): nothing in it names
 * a variable of the class that writes it, so it means the same replayed in
 * any other class. */
function literalOnlyChain(chain) {
  const rest = blankLiterals(chain)
    .replace(/`[^`]*`|'[^']*'|\|[^|]*\|/g, '')
    .replace(/->\s*\w+\s*\(/g, '')
    .replace(/\b\w+\s*=/g, '')
    .replace(/abap_(?:true|false)/gi, '');
  return /^[\s()]*$/.test(rest);
}

/** The builder helpers a class offers OTHER classes, as static methods
 *  (`CLASS-METHODS`), lower case `method` -> helper:
 *
 *    { kind: 'factory', chain }   RETURNING a builder handle, body exactly
 *                                 `result = <builder>=>factory( )[->chain].`
 *                                 with a literal-only chain - the root of a
 *                                 view or popup a views class hands out
 *    { kind: 'stringify' }        IMPORTING one builder handle, RETURNING a
 *                                 string, body `result = handle->stringify( )`
 *                                 (and whatever it does to the string after)
 *
 *  What the class index carries (`builderHelpers`) and prepareAbap( ) replays
 *  in a class that calls `zcl_views=>factory_view( )` - one level deep and
 *  no further: a helper that takes arguments into its chain, builds in
 *  branches or calls another helper is not one of these, and a class using
 *  it keeps its builder calls unplaced. Null when the class offers none. */
export function builderHelpersOf(source) {
  const content = scrub(String(source));
  if (!/\bCLASS-METHODS\b/i.test(content)) return null;
  const d = dialectOf(content);
  if (!new RegExp(d.handleType, 'i').test(content)) return null;
  const impl = content.search(/\bCLASS\s+\S+\s+IMPLEMENTATION\b/i);
  if (impl < 0) return null;
  /* the builder class itself: its own static factory( ) returns a handle
   * built from nothing, so read as a helper it was replayed into every class
   * that calls `<builder>=>factory( )` - and no view of the run was
   * reconstructed (abap2UI5, whose src/02 holds the builder, checked 0 of
   * 28 views and stayed green) */
  const own = /\bCLASS\s+([\w\/]+)\s+IMPLEMENTATION\b/i.exec(content.slice(impl))[1].toLowerCase();
  if (BUILDERS.some((b) => b.class.toLowerCase() === own)) return null;
  const def = content.slice(0, impl);
  const out = new Map();
  for (const mm of content.slice(impl).matchAll(/\bMETHOD\s+([\w\/]+)\s*\.([\s\S]*?)\bENDMETHOD\b/gi)) {
    const name = mm[1].toLowerCase();
    const sig = new RegExp(String.raw`\bCLASS-METHODS\s*:?\s*${reEscape(name)}\b([^.]*)\.`, 'i').exec(def)?.[1];
    if (!sig) continue;
    const ret = new RegExp(String.raw`\bRETURNING\s+VALUE\(\s*(\w+)\s*\)\s+(${d.handleType}|TYPE\s+string)\b`, 'i').exec(sig);
    if (!ret) continue;
    const result = ret[1].toLowerCase();
    const stmts = statementSpans(mm[2]).map((st) => st.text.trim()).filter(Boolean);
    if (/^TYPE\s+REF/i.test(ret[2])) {
      if (stmts.length !== 1) continue;
      const f = new RegExp(String.raw`^${result}\s*=\s*${d.factory}\s*\(\s*\)\s*(->[\s\S]*)?$`, 'i').exec(stmts[0]);
      if (!f || (f[1] && !literalOnlyChain(f[1]))) continue;
      out.set(name, { kind: 'factory', chain: f[1] ?? '' });
    } else {
      const params = [...sig.matchAll(new RegExp(String.raw`!?(\w+)\s+${d.handleType}\b`, 'gi'))].map((p) => p[1].toLowerCase());
      if (params.length !== 1) continue;
      const str = new RegExp(String.raw`^${result}\s*=\s*${params[0]}\s*->\s*stringify\s*\(\s*\)$`, 'i');
      const at = stmts.findIndex((st) => str.test(st));
      if (at < 0) continue;
      /* `rewrites`: the body does more to the string than hand it back - the
       * xmlns completion a views class may do; besides it only an
       * `IF … IS NOT BOUND. RETURN. ENDIF.` guard is plain */
      const plain = stmts.every((st, i) => i === at || /^(?:IF\s+\w+\s+IS\s+(?:NOT\s+BOUND|INITIAL)|RETURN|ENDIF)$/i.test(st));
      out.set(name, { kind: 'stringify', rewrites: !plain });
    }
  }
  /* The static helpers whose BODY the caller's replay can run (`def`): the
   * handle helpers parseHelpers( ) reads in any class (void, ret, chain -
   * each taking a handle), and a RETURNING-handle helper that takes none
   * (`root`: `xml_build_page( client i_title )`, a factory with
   * statements). Positions are dropped - the body is not the caller's
   * source - and its parameters other than handles stay unresolved there. */
  const statics = new Set([...def.matchAll(/\bCLASS-METHODS\b\s*:?\s*(\w+)/gi)].map((m) => m[1].toLowerCase()));
  const attach = (name, d2) => {
    const h = out.get(name) ?? { kind: 'replay' };
    out.set(name, { ...h, def: { ...d2, bodyBase: null } });
  };
  for (const [name, h] of parseHelpers(content, d)) if (statics.has(name)) attach(name, h);
  // the class's own source: a replayed body resolves its names against it
  Object.defineProperty(out, 'content', { value: content });
  for (const mm of content.slice(impl).matchAll(/\bMETHOD\s+([\w\/]+)\s*\.([\s\S]*?)\bENDMETHOD\b/gi)) {
    const name = mm[1].toLowerCase();
    if (!statics.has(name) || out.get(name)?.def) continue;
    const sig = new RegExp(String.raw`\bCLASS-METHODS\s*:?\s*${name}\b([^.]*)\.`, 'i').exec(def)?.[1];
    const ret = sig && new RegExp(String.raw`\bRETURNING\s+VALUE\(\s*(\w+)\s*\)\s+${d.handleType}\b`, 'i').exec(sig);
    if (!ret) continue;
    const head = sig.slice(0, ret.index);
    if (new RegExp(d.handleType, 'i').test(head)) continue; // takes a handle: parseHelpers' case
    attach(name, { kind: 'root', ret: ret[1].toLowerCase(), body: mm[2], params: typedNames(head) });
  }
  return out.size ? out : null;
}

/* The builder helpers of the OTHER classes of the run, keyed `class=>method`
 * (lower case) - what the replay looks a static call up in. */
export function foreignHelpersOf(classIndex, own) {
  const out = new Map();
  // class -> its own helpers by bare name, for the calls a replayed body
  // makes inside its class (`factory_view( )`, `set_colors( view )`)
  out.classes = new Map();
  for (const [cls, facts] of classIndex ?? []) {
    if (cls === own || !facts?.builderHelpers) continue;
    const mine = new Map();
    for (const [m, h] of facts.builderHelpers) {
      out.set(`${cls}=>${m}`, h);
      if (h.def) mine.set(m, h.def);
    }
    out.classes.set(cls, { helpers: mine, content: facts.builderHelpers.content ?? '' });
  }
  return out;
}

/* The calls of those helpers, by kind: `factory` matches the call of a
 * factory helper anywhere, `stringify` one of a stringify helper with its
 * single argument captured (`m[2]`), the `class=>method` in `m[1]`. */
export function foreignCallRe(helpers) {
  const keys = (kind) => [...helpers].filter(([, h]) => h.kind === kind).map(([k]) => {
    const [cls, m] = k.split('=>');
    return `${reEscape(cls)}\\s*=>\\s*${reEscape(m)}`;
  });
  const f = keys('factory');
  const st = keys('stringify');
  const withDef = (pred) => [...helpers].filter(([, h]) => h.def && pred(h)).map(([k]) => {
    const [cls, m] = k.split('=>');
    return `${reEscape(cls)}\\s*=>\\s*${reEscape(m)}`;
  });
  const roots = withDef((h) => h.kind !== 'factory' && h.def.kind === 'root');
  const replay = withDef((h) => h.kind !== 'factory' && h.kind !== 'stringify');
  return {
    // a root helper opens a view like a factory does
    root: roots.length ? new RegExp(`(?:${roots.join('|')})\\s*\\(`, 'i') : null,
    // a call of a helper whose body is replayed: m[1] class, m[2] method
    replay: replay.length ? new RegExp(`(?<![\\w/])([\\w/]+)\\s*=>\\s*(\\w+)\\s*\\(`, 'i') : null,
    factory: f.length ? new RegExp(`(?:${f.join('|')})\\s*\\(`, 'i') : null,
    stringify: st.length ? new RegExp(`(${st.join('|')})\\s*\\(\\s*(?:\\w+\\s*=\\s*)?(?:me->)?(\\w+)\\s*\\)`, 'i') : null,
    // any call of a stringify helper, whatever it is given
    stringifyHead: st.length ? new RegExp(`(?:${st.join('|')})\\s*\\(`, 'i') : null,
  };
}

const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
