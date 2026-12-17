/*
 * lifecycle-rules — what the app CLASS does across a roundtrip.
 *
 * Split out of lib/abap-rules.mjs when its entry point had grown to 600 lines
 * and 55% of a 2,000-line file sat in two functions. These belong together as
 * one subject: the abap2UI5 dispatcher, and the ways a class can be written so
 * that it works standalone, indefinitely, and stops working the moment
 * something navigates into it.
 *
 * What is left here are the READERS the lifecycle rules share:
 *
 *   dispatchFacts            the methods' bodies and whether a stretch of
 *                            code puts a view on screen, for the dispatch rules
 *   displayFlow              the display calls of a class and the statement
 *                            sequence each sits in, for the three flow rules
 *   handsClientOn, ownCalls, the two navigated-branch fixes
 * The rules themselves are one file each under lib/rules/ (unconditional-
 * popup-display, display-after-nav-app-call, double-display-in-branch,
 * missing-view-display-on-navigated, missing-on-navigated-branch, and the
 * ones split out before them); checkAbapRules( ) runs them.
 *
 * Each rule is run from exactly the point in checkAbapRules its code used to
 * sit at, in the order it used to run. That matters: the entry point's
 * `report( )` collapses repeats and the FIRST finding of a shape wins, so the
 * ORDER of these calls is part of the output, not a detail. `npm test` and a
 * diff of the 637-file corpus before and after are what prove the move
 * changed nothing.
 */
import { ifBranchEnd, branchTail, methodSpans } from './abap-source.mjs';
import { parenRegion, blankLiterals, skipWs, ciAt, clientArrows } from './abap.mjs';




/* Whether the class hands a stringified view to its CALLER: `result =
 * view->stringify( )` where `result` is a RETURNING, EXPORTING or CHANGING
 * parameter of the method the statement is in. That is a view-building
 * helper (abap-cloud-gui's `z2ui5_cl_cgui_list=>stringify( )`, whose caller
 * displays what it returns), not an app that forgot to display - the rule
 * named both until 2026-10. Read off the signature in this source; a method
 * declared elsewhere (an interface's) is not taken on trust. */
export function handsOutStringify(src) {
  const spans = methodSpans(src);
  for (const m of src.matchAll(/->\s*stringify\s*\(/gi)) {
    const head = src.slice(src.lastIndexOf('.', m.index) + 1, m.index);
    const target = /^\s*(\w+)\s*=(?![=>])/.exec(head)?.[1].toLowerCase();
    const method = spans.find((sp) => sp.from <= m.index && m.index < sp.to);
    if (!target || !method) continue;
    const decl = new RegExp(`\\bMETHODS(?:\\s*:)?\\s+${method.name}\\b([^.]*)\\.`, 'i').exec(src);
    if (decl && outwardParameters(decl[1]).has(target)) return true;
  }
  return false;
}

/* Whether the class hands a BUILDER HANDLE to its caller: the factory's
 * result assigned to a RETURNING, EXPORTING or CHANGING parameter of the
 * method it is called in - straight (`result = z2ui5_cl_ui5_view_builder=>
 * factory( )`, a chain on it included) or through a local of that method
 * (`DATA(view) = …factory( ).` … `result = view.`). That is a views helper:
 * its caller, in another class, builds on the handle and displays it, and
 * the helper reporting view-never-displayed (an error) was the false
 * positive. `factory` is the dialect's factory pattern (dialectOf( ));
 * signatures are read off this source, as in handsOutStringify( ). */
export function handsOutBuilder(src, factory) {
  const spans = methodSpans(src);
  const outward = (method) => {
    const decl = new RegExp(`\\bMETHODS(?:\\s*:)?\\s+${method.name}\\b([^.]*)\\.`, 'i').exec(src);
    return decl ? outwardParameters(decl[1]) : new Set();
  };
  for (const m of src.matchAll(new RegExp(`${factory}\\s*\\(`, 'gi'))) {
    const head = src.slice(src.lastIndexOf('.', m.index) + 1, m.index);
    const t = /^\s*(?:DATA\(\s*(\w+)\s*\)|(\w+))\s*=(?![=>])\s*$/i.exec(head);
    const method = spans.find((sp) => sp.from <= m.index && m.index < sp.to);
    if (!t || !method) continue;
    const names = outward(method);
    const target = (t[1] || t[2]).toLowerCase();
    if (names.has(target)) return true;
    // a local holding the handle, assigned to an outward parameter later in the method
    const body = src.slice(m.index, method.to);
    for (const a of body.matchAll(new RegExp(`(?:^|\\.)\\s*(\\w+)\\s*=\\s*${target}\\s*\\.`, 'gi'))) {
      if (names.has(a[1].toLowerCase())) return true;
    }
  }
  return false;
}

/* The EXPORTING, CHANGING and RETURNING parameter names of a METHODS
 * statement's signature (lower case): the word in front of each TYPE/LIKE,
 * `VALUE( )`/`REFERENCE( )` unwrapped. */
function outwardParameters(signature) {
  const names = new Set();
  let outward = false;
  const toks = signature.split(/[\s()]+/).filter(Boolean);
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i].toUpperCase();
    if (/^(?:IMPORTING|EXPORTING|CHANGING|RETURNING|RAISING|EXCEPTIONS)$/.test(t)) outward = /^(?:EXPORTING|CHANGING|RETURNING)$/.test(t);
    else if (outward && (t === 'TYPE' || t === 'LIKE') && i > 0) names.add(toks[i - 1].toLowerCase());
  }
  return names;
}

/* Does the IF construct whose condition ends at `from` carry an ELSE at its
 * own level? Walks its branches with ifBranchEnd; an ELSEIF continues, an
 * ELSE answers yes, ENDIF (or the method's end) answers no. */
export function hasOwnElse(text, from) {
  let at = from;
  for (let guard = 0; guard < 200; guard++) {
    const p = ifBranchEnd(text, at);
    const tok = text.slice(p).match(/^(ELSEIF|ELSE|ENDIF|ENDMETHOD)\b/i)?.[1].toUpperCase();
    if (tok === 'ELSE') return true;
    if (tok !== 'ELSEIF') return false;
    at = p + 'ELSEIF'.length;
  }
  return true;
}

/* The names a branch declares for itself: `DATA x`, `DATA(x)` (also inside
 * `INTO DATA(x)`, `REF DATA(x)`), `FIELD-SYMBOLS <x>` and `FIELD-SYMBOL(<x>)`.
 * Chained declarations (`DATA: a …, b …`) name their first entry only - a
 * statement copied past a missed one is exactly the case this guards, but a
 * chain inside a lifecycle arm has not been seen in any corpus. */
function branchLocals(branch) {
  const names = new Set();
  for (const m of branch.matchAll(/\bDATA\s*\(\s*(\w+)\s*\)|\bDATA\s*:?\s+(\w+)|\bFIELD-SYMBOL\s*\(\s*(<\w+>)\s*\)|\bFIELD-SYMBOLS\s*:?\s+(<\w+>)/gi)) {
    names.add(m[1] ?? m[2] ?? m[3] ?? m[4]);
  }
  return names;
}

/* The arms that follow the branch ending at `branchEnd` in its own IF
 * construct: whether any follow, whether the construct ends in an ELSE, and
 * where its ENDIF stands. */
function chainAfter(text, branchEnd) {
  let at = branchEnd;
  let arms = 0;
  for (let guard = 0; guard < 200; guard++) {
    const tok = text.slice(at).match(/^(ELSEIF|ELSE|ENDIF|ENDMETHOD)\b/i)?.[1].toUpperCase();
    if (tok === 'ENDIF') return { arms, hasElse: false, endif: at };
    if (tok === 'ELSE') return { arms: arms + 1, hasElse: true, endif: -1 };
    if (tok !== 'ELSEIF') return { arms, hasElse: false, endif: -1 };
    arms++;
    at = ifBranchEnd(text, at + 'ELSEIF'.length);
  }
  return { arms, hasElse: false, endif: -1 };
}

/* The fix for a dispatcher with no check_on_navigated( ) branch: the two
 * lines the remedy shows, written before the token that ends the init
 * branch — `ELSEIF <handle>->check_on_navigated( ).` and the init branch's
 * own display statement, copied from the ORIGINAL source. Mechanical only
 * when the init branch has exactly ONE statement at its own level that
 * displays (itself, or through a method of the class), and the branch-end
 * token has its line to itself; anything else is reported without a fix.
 * `body` is the literal-blanked dispatcher body, `base` where it starts in
 * the source, `init` the match of its check_on_init( ) condition. */
export function navigatedBranchFix({ body, base, init, source, redisplays, callsApps }) {
  const condEnd = init.index + init[0].length;
  const branchEnd = ifBranchEnd(body, condEnd);
  const found = singleDisplayStatement({ body, base, condEnd, branchEnd, source, redisplays });
  if (!found) return null;
  /* Where the new arm goes. A called app that leaves with an event -
   * `nav_app_leave( event = … )`, how the confirm and select popups hand
   * back their result - raises check_on_navigated( ) AND that event on the
   * same roundtrip. Right behind the init branch the new arm would then be
   * taken instead of the event arms that follow it, and the popup's result
   * would never arrive. So in a class that calls other apps the arm goes
   * LAST, where it only catches the roundtrips on which the chain did
   * nothing at all; a chain that ends in an ELSE has no such place, and is
   * reported without a fix. */
  let endAt = branchEnd;
  if (callsApps) {
    const chain = chainAfter(body, branchEnd);
    if (chain.hasElse) return null;
    if (chain.arms > 0) {
      if (chain.endif === -1) return null;
      endAt = chain.endif;
    }
  }
  const tokenAt = base + endAt;
  const lineStart = source.lastIndexOf('\n', tokenAt - 1) + 1;
  if (source.slice(lineStart, tokenAt).trim() !== '') return null;
  const ifAt = base + init.index;
  const ifIndent = source.slice(source.lastIndexOf('\n', ifAt - 1) + 1, ifAt);
  if (ifIndent.trim() !== '') return null;
  const indent = found.indent ?? `${ifIndent}  `;
  const handle = clientArrows(init[0]).next().value?.handle ?? 'client';
  return [{ start: lineStart, end: lineStart, text: `${ifIndent}ELSEIF ${handle}->check_on_navigated( ).\n${indent}${found.text}\n` }];
}

/* The ONE statement of a branch, at the branch's own level, that displays
 * (itself or through a method of the class): its original text and the
 * indentation of its line. Null when the branch has none or several - the
 * two cases where copying it would be a guess. `body` is literal-blanked
 * text starting at `base` in `source`; the branch runs from `condEnd`
 * (just past the condition's opening paren) to `branchEnd`. */
function singleDisplayStatement({ body, base, condEnd, branchEnd, source, redisplays }) {
  const branch = body.slice(condEnd, branchEnd);
  const stmts = [];
  let depth = 0;
  let paren = 1;   // inside the `check_on_…(` the condition match ends on
  let start = 0;
  let first = true;
  for (let i = 0; i < branch.length; i++) {
    const c = branch[i];
    if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    else if (c === '.' && paren === 0) {
      if (first) { first = false; start = i + 1; continue; }
      const text = branch.slice(start, i).trim();
      const head = text.match(/^(IF|CASE|LOOP|DO|WHILE|TRY|ENDIF|ENDCASE|ENDLOOP|ENDDO|ENDWHILE|ENDTRY)\b/i)?.[1].toUpperCase();
      if (head && !head.startsWith('END')) depth++;
      else if (head) depth--;
      else if (depth === 0 && text) stmts.push({ text, start: condEnd + start, end: condEnd + i + 1 });
      start = i + 1;
    }
  }
  const displays = stmts.filter((s) => redisplays(s.text));
  if (displays.length !== 1) return null;
  const s = displays[0];
  const text = source.slice(base + s.start, base + s.end).trim();
  if (!text) return null;
  /* A statement that reads a variable the branch itself declares cannot be
   * copied out of it: `DATA(view) = …factory( ).` in the init arm and
   * `client->view_display( view->stringify( ) ).` copied into another arm
   * compiles - an inline declaration is method-wide in ABAP - and then
   * dereferences an initial reference on the first navigated roundtrip. */
  for (const name of branchLocals(branch)) {
    const esc = name.replace(/[<>]/g, (c) => `\\${c}`);
    if (new RegExp(`(?<![\\w>~-])${esc}(?!\\w|\\s*\\()`, 'i').test(blankLiterals(text))) return null;
  }
  const stmtBegin = base + s.start + source.slice(base + s.start, base + s.end).search(/\S/);
  const stmtIndent = source.slice(source.lastIndexOf('\n', stmtBegin - 1) + 1, stmtBegin);
  return { text, indent: stmtIndent.trim() === '' ? stmtIndent : null };
}

/* The fix for a check_on_navigated( ) branch that never re-displays: the
 * init branch's single display statement (the same method, the same
 * condition shape) is written as the navigated branch's last statement,
 * before the token that ends it. Null without exactly one such statement to
 * copy, or where the end token shares its line. `src` is the whole class,
 * literal-blanked; `at` the navigated IF match, `end` where its branch ends. */
export function navigatedRedisplayFix({ src, source, at, end, redisplays }) {
  const method = [...src.matchAll(/\bMETHOD\s+[\w~]+\s*\.([\s\S]*?)\bENDMETHOD\b/gi)]
    .find((mm) => mm.index <= at && at < mm.index + mm[0].length);
  // a bare dispatcher (a snippet, no METHOD around it) is its own body
  const base = method ? method.index + method[0].length - 'ENDMETHOD'.length - method[1].length : 0;
  const body = method ? method[1] : src;
  const init = /\b(?:ELSE)?IF\s+(?:me->)?\w*client\s*->check_on_init\s*\(/i.exec(body);
  if (!init) return null;
  const condEnd = init.index + init[0].length;
  const found = singleDisplayStatement({ body, base, condEnd, branchEnd: ifBranchEnd(body, condEnd), source, redisplays });
  if (!found) return null;
  const lineStart = source.lastIndexOf('\n', end - 1) + 1;
  if (source.slice(lineStart, end).trim() !== '') return null;
  const ifIndent = source.slice(source.lastIndexOf('\n', at - 1) + 1, at);
  if (ifIndent.trim() !== '') return null;
  return [{ start: lineStart, end: lineStart, text: `${found.indent ?? `${ifIndent}  `}${found.text}\n` }];
}

/* The names `/(?:^|[^\w>])(?:me->)?(\w+)\s*\(/gi` captured: every word a
 * paren follows, blanks allowed, called bare or through `me->` - not
 * `other->meth(` or `cl=>meth(`, whose `>` in front turns them away. Read
 * word by word, where that regex restarted inside every long word no paren
 * follows. The character in front belongs to the match, so it has to lie
 * past the previous call's paren: in `a(b(` only `a` is read, as the regex
 * reads it. */
export function* ownCalls(code) {
  let last = 0;
  for (const w of code.matchAll(/\w+/g)) {
    const paren = skipWs(code, w.index + w[0].length);
    if (code[paren] !== '(') continue;
    const at = ciAt(code, w.index - 4, 'me->') ? w.index - 4 : w.index;
    if (at > 0 && (at - 1 < last || /[\w>]/.test(code[at - 1]))) continue;
    last = paren + 1;
    yield w[0];
  }
  /* …and the older spelling of the same call, `CALL METHOD view_display.`
   * or `CALL METHOD me->view_display EXPORTING …`: no paren follows the
   * name, so the scan above never saw it, and a navigated branch that
   * re-displays through it was reported as one that does not. A name the
   * paren follows (`CALL METHOD view_display( ).`) was read above already. */
  for (const c of code.matchAll(CALL_METHOD_OWN)) {
    if (code[skipWs(code, c.index + c[0].length)] !== '(') yield c[1];
  }
}
const CALL_METHOD_OWN = /\bCALL\s+METHOD\s+(?:me\s*->\s*)?(\w+)\b(?!\s*(?:->|=>|~))/gi;

/* What the dispatch rules share about a class: its methods' bodies by name,
 * and whether a stretch of code puts a view on screen - itself or through
 * a method of the class it calls. Read once per source (the rules ask in
 * turn), for the rule files (lib/rules/) and checkLifecycleDispatch( ). */
let factsMemo = { src: null, facts: null };
export function dispatchFacts(src) {
  if (factsMemo.src === src) return factsMemo.facts;
  /* The client handle is conventionally named `client`, but a corpus is not
   * obliged to: abap2UI5/samples-stack's app 319 calls it `m_client`, others
   * use `mo_client` or reach it as `me->client`. Every lifecycle rule below
   * used to hard-code `client->` and was therefore BLIND to those classes -
   * app 319 has no check_on_navigated( ) branch and no rule saw it. Matching
   * the handle by shape rather than by one spelling closes that. */
  /* The methods of this class, by name, with where each body starts - the
   * rules below follow a call into its body: a branch that hands the view
   * back through `set_view( )`, a `main( )` that delegates to `dispatch( )`,
   * two fork arms that call the same display helper. */
  const bodies = new Map();
  for (const mm of src.matchAll(/\bMETHOD\s+([\w~]+)\s*\.([\s\S]*?)\bENDMETHOD\b/gi)) {
    bodies.set(mm[1].toLowerCase().replace(/^.*~/, ''), {
      text: mm[2],
      start: mm.index + mm[0].length - 'ENDMETHOD'.length - mm[2].length,
    });
  }
  /* A display is a call ON an object: `client->view_display( )`,
   * `mo_client->…`. A bare name - or `me->view_display( )` - that is a
   * method of THIS class is only called so (the corpus names its view
   * builder exactly that) and is followed into its body below like any own
   * method. Read as the client call, a sub-app that only builds into its
   * parent's view (samples apps 105 and 112 under 104) counted as
   * displaying, and was told to add a check_on_navigated( ) branch for a
   * display it never makes. A bare display name the class does NOT define
   * is inherited, and still counts. */
  const DISPLAY_NAME = '(?:view_display|nest2?_view_display|popup_display|popover_display|nav_app_call|nav_app_leave)';
  /* `client->view_display( … )`, or `CALL METHOD client->view_display
   * EXPORTING val = …` - the older spelling has no paren after the name */
  const REDISPLAY = new RegExp(`(?<!\\bme\\s*)(?:->|=>)\\s*${DISPLAY_NAME}\\s*\\(|\\bCALL\\s+METHOD\\s+(?:me\\s*->\\s*)?(?!me\\b)\\w+\\s*(?:->|=>)\\s*${DISPLAY_NAME}\\b`, 'i');
  const INHERITED_DISPLAY = new RegExp(`^${DISPLAY_NAME}$`, 'i');
  /* Does this code put a view on screen - itself, or through a method of
   * this class it calls, a few levels deep? The promise a branch makes is
   * that it hands a view back SOMEWHERE, not that it does so inline. */
  const redisplays = (code, seen = new Set()) => {
    if (REDISPLAY.test(code)) return true;
    if (seen.size > 8) return false;
    for (const call of ownCalls(code)) {
      const name = call.toLowerCase();
      if (!bodies.has(name) && INHERITED_DISPLAY.test(name)) return true;
      if (seen.has(name) || !bodies.has(name)) continue;
      seen.add(name);
      if (redisplays(bodies.get(name).text, seen)) return true;
    }
    return false;
  };
  const facts = { bodies, redisplays };
  factsMemo = { src, facts };
  return facts;
}

/* The display FLOW of a class, read once per source for the three rules
 * that walk the statement sequence a call sits in (unconditional-popup-
 * display, display-after-nav-app-call, double-display-in-branch). */
let flowMemo = { src: null, flow: null };
export function displayFlow(src) {
  if (flowMemo.src === src) return flowMemo.flow;
  const { bodies } = dispatchFacts(src);
  /* Three rules over the statement SEQUENCE a call sits in — `branchTail`
   * hands back what runs whenever the call runs, nested blocks blanked, so
   * each is a regex over that text and nothing more.
   *
   * They read `blank`, not `src`: `scrub( )` blanks comments and KEEPS literal
   * content, and a sample that TELLS the reader what it does quotes the call
   * it makes (`… handed to client->view_display( ). `). Read raw, that
   * sentence is a display call in the same sequence as the real one, and the
   * real one gets reported as the second of two. `branchTail( )` blanks the
   * tails it hands back already; these are the outer scans that pick the
   * statements to walk from, and `blankLiterals( )` is offset-for-offset, so
   * every index reported still addresses `src`. */
  const DISPLAY = /\b(?:me->)?\w*client\s*->\s*(view_display|nest_view_display|nest2_view_display|popup_display|popover_display)\s*\(/gi;
  const SLOT = { view_display: 'MAIN', nest_view_display: 'NEST', nest2_view_display: 'NEST2', popup_display: 'POPUP', popover_display: 'POPOVER' };
  const blank = blankLiterals(src);
  /* the index just past the statement a call at `index` belongs to */
  const afterStatement = (index) => {
    const open = src.indexOf('(', index);
    const { end } = parenRegion(src, open);
    if (end === undefined) return -1;
    const dot = blank.indexOf('.', end);
    return dot === -1 ? -1 : dot + 1;
  };
  /* A display call is not always written out where it runs: the corpus
   * idiom is a `view_display( )` or `popup_display( )` METHOD of the class
   * that builds the view and hands it over, and `main( )` calls that. Two
   * of the three flow rules asked only for the spelled-out client call and
   * so never saw the idiom - a `popup_display( )` helper called at the top
   * level of main( ), a `nav_app_call( )` followed by the helper. So a
   * call to a method of this class counts as the display that method (or
   * one it calls, a few levels deep) issues. `displayIn` answers which. */
  const displayIn = (name, re, seen = new Set()) => {
    if (seen.has(name) || seen.size > 8 || !bodies.has(name)) return null;
    seen.add(name);
    const body = blankLiterals(bodies.get(name).text);
    const hit = re.exec(body);
    if (hit) return hit[1].toLowerCase();
    for (const call of body.matchAll(/(?:^|[^\w>])(?:me->)?(\w+)\s*\(/g)) {
      const via = displayIn(call[1].toLowerCase(), re, seen);
      if (via) return via;
    }
    return null;
  };
  /* the first display in `text`, written out or through a helper: where it
   * stands and the slot method it reaches. `re` is a non-global copy. */
  const displayCallIn = (text, re) => {
    const direct = re.exec(text);
    const found = direct ? { index: direct.index, member: direct[1].toLowerCase() } : null;
    for (const call of text.matchAll(/(?:^|[^\w>])(?:me->)?(\w+)\s*\(/g)) {
      if (found && call.index >= found.index) break;
      const via = displayIn(call[1].toLowerCase(), re);
      if (via) return { index: call.index + call[0].indexOf(call[1]), member: via };
    }
    return found;
  };
  /* The first display that runs WHENEVER `text` runs (a method body, or
   * main( )'s): at its own level - `branchTail( )`, every IF / CASE / LOOP /
   * TRY blanked - with no RETURN / LEAVE / CHECK / EXIT ahead of it, and
   * through a call to a method of this class only when that call is made
   * so too and the display is unconditional in the callee as well. One
   * guarded level makes the whole path conditional: `on_after_layout( )`
   * opening with `IF client->check_on_navigated( ) = abap_false. RETURN.
   * ENDIF.`, or an `on_event( )` that displays from one WHEN arm, is not a
   * display on every roundtrip although main( ) calls it unconditionally.
   * `displayIn( )` above answers "displays anywhere"; this one answers
   * "displays always". */
  const unconditionalCallIn = (text, re, seen = new Set()) => {
    const tail = branchTail(text, 0).text;
    // the first statement that may leave, read once: a re-scan of the text
    // ahead of every call made a long method quadratic
    const leaves = blankLiterals(text).search(/\b(?:RETURN|LEAVE|CHECK|EXIT)\b/i);
    const guarded = (i) => leaves >= 0 && leaves < i;
    const direct = re.exec(tail);
    const found = direct && !guarded(direct.index) ? { index: direct.index, member: direct[1].toLowerCase() } : null;
    for (const call of tail.matchAll(/(?:^|[^\w>])(?:me->)?(\w+)\s*\(/g)) {
      const at = call.index + call[0].indexOf(call[1]);
      if ((found && at >= found.index) || guarded(at)) break;
      const name = call[1].toLowerCase();
      if (seen.has(name) || seen.size > 8 || !bodies.has(name)) continue;
      seen.add(name);
      const via = unconditionalCallIn(blankLiterals(bodies.get(name).text), re, seen);
      if (via) return { index: at, member: via.member };
    }
    return found;
  };
  const DISPLAY_ONE = new RegExp(DISPLAY.source, 'i');
  const POPUP_ONE = /\b(?:me->)?\w*client\s*->\s*(popup_display|popover_display)\s*\(/i;
  const flow = { DISPLAY, SLOT, blank, afterStatement, displayCallIn, unconditionalCallIn, DISPLAY_ONE, POPUP_ONE };
  flowMemo = { src, flow };
  return flow;
}

/* The branch usually does not display anything ITSELF - it calls
 * `set_view( )` or `on_navigation( )`, and that method displays. Reading
 * only the branch text called three correct samples broken and offered a
 * fix that would have displayed the view twice. So `redisplays( )`
 * follows a call to a method of this class, a few levels deep.
 *
 * A branch that hands `client` to ANOTHER object is not judged either:
 * `mo_controller->on_navigated( client )` may well display through the
 * handle it was given, and the linter does not see that class. The same
 * restraint viewIds( ) shows towards a `->` call that receives client. */
/** A call whose target this source does not name: `CALL METHOD
 *  obj->(name)`, `CALL METHOD (name)`, `CALL METHOD cls=>(name)`,
 *  `obj->(name)( )`, and `CREATE OBJECT … TYPE (name)` - an object of a
 *  class picked at runtime. Read on code with literals blanked (a quoted
 *  `('RENDER')` is still a parenthesised name). What such a call does with
 *  the screen is not decidable here, so a rule that asks "does anything
 *  re-display" has to stand down rather than answer no. The name in
 *  `->( … )` is `[^()]*` alone: a `\s*` in front of it matched the same
 *  blanks, and `->(` before a long run of them (a blanked comment or
 *  literal) cost the square of its length. */
export const DYNAMIC_CALL = /\bCALL\s+METHOD\s+(?:[\w/]+(?:->|=>))*\(|->\s*\([^()]*\)\s*\(|\bCREATE\s+OBJECT\s+[\w>-]+\s+TYPE\s*\(/i;

export function handsClientOn(code) {
  // from the start of a receiver run only: tried inside it too, every
  // try re-read the run (quadratic on a long one), for the same matches
  for (const m of code.matchAll(/(?<![\w>-])([\w>-]+)\s*(?:->|=>)\s*\w+\s*\(/g)) {
    // the client's own calls are not a hand-over, whatever they are given
    if (/^\w*client$/i.test(m[1].replace(/^.*->/, ''))) continue;
    const { body } = parenRegion(code, m.index + m[0].length - 1);
    // `client` as a whole argument - not `client->get( )`, a value read off it
    if (/(?:^|[\s(=])(?:me->)?\w*client(?=\s*(?:\)|$)|\s)/i.test(body)) return true;
  }
  return false;
}

/* The ARMS a statement of a method runs under: the IF / ELSEIF / ELSE / WHEN
 * branches around it, outermost first, each classified by what decides it -
 *
 *   init        IF client->check_on_init( ).
 *   navigated   IF client->check_on_navigated( ).
 *   event       check_on_event( `X` ), get_event( ) = `X` (either side, EQ),
 *               a WHEN of a CASE over the event (`names` the literals it
 *               handles, null for WHEN OTHERS, a constant, a bare
 *               check_on_event( ) or the ELSE of a lifecycle fork)
 *   other       any other condition - and a lifecycle or event test negated
 *               or combined with AND, which this reader does not take apart
 *   loop        LOOP / DO / WHILE: the body may run any number of times
 *   try         the TRY body: runs whenever the TRY runs (CATCH is other)
 *
 * Read off the model's statements (keywords folded, literals one token), so
 * case, comments and literal content are decided once. A structural
 * statement itself (IF, WHEN, ENDIF, …) carries no arms of its own.
 * Returns [{ statement, arms }] in source order. Shared by
 * style-block-per-view (is a display reached from an event branch?) and
 * timer-tick-changes-state (which statements does a tick run?). */
const EVENT_READ = '(?:get_event\\s*\\(\\s*\\)|get\\s*\\(\\s*\\)\\s*-\\s*event)';
const EVENT_LIT = '[`\'|]([A-Za-z0-9_]+)[`\'|]';
const EVENT_TESTS = [
  new RegExp(`check_on_event\\s*\\(\\s*(?:val\\s*=\\s*)?${EVENT_LIT}`, 'gi'),
  new RegExp(`${EVENT_READ}\\s*(?:=|\\bEQ\\b)\\s*${EVENT_LIT}`, 'gi'),
  new RegExp(`${EVENT_LIT}\\s*(?:=|\\bEQ\\b)\\s*(?:\\w+->)?${EVENT_READ}`, 'gi'),
];

function conditionArm(text) {
  const lifecycle = /check_on_(init|navigated)\s*\(\s*\)/i.exec(text);
  const names = EVENT_TESTS.flatMap((re) => [...text.matchAll(re)].map((m) => m[1].toUpperCase()));
  const anyEvent = /check_on_event\s*\(\s*\)/i.test(text);
  if (/\bAND\b/i.test(text)) return { kind: 'other' };
  if (lifecycle) {
    if (/abap_false|\bNOT\b|\bIS\s+INITIAL\b|<>|\bNE\b/i.test(text) || names.length) return { kind: 'other' };
    return { kind: /check_on_init/i.test(text) && !/check_on_navigated/i.test(text) ? 'init' : 'navigated' };
  }
  if (names.length) return { kind: 'event', names };
  if (anyEvent) return { kind: 'event', names: null };
  return { kind: 'other' };
}

const OPENS = new Map([['IF', 'IF'], ['CASE', 'CASE'], ['LOOP', 'LOOP'], ['DO', 'DO'], ['WHILE', 'WHILE'], ['TRY', 'TRY']]);
const CLOSES = new Map([['ENDIF', 'IF'], ['ENDCASE', 'CASE'], ['ENDLOOP', 'LOOP'], ['ENDDO', 'DO'], ['ENDWHILE', 'WHILE'], ['ENDTRY', 'TRY']]);

const armsMemo = new WeakMap();
export function branchArms(method, src) {
  if (armsMemo.has(method)) return armsMemo.get(method);
  const out = [];
  const stack = [];
  const after = (s) => src.slice(s.tokens[1]?.start ?? s.end, s.end);
  for (const s of method.statements) {
    const k = s.keyword;
    const top = stack[stack.length - 1];
    if (OPENS.has(k)) {
      // a WHEN or IF inside a COND #( )/SWITCH #( ) is part of an
      // expression, never a statement head - only real heads arrive here
      const type = OPENS.get(k);
      let arm;
      if (type === 'IF') arm = conditionArm(after(s));
      else if (type === 'CASE') arm = null;
      else if (type === 'TRY') arm = { kind: 'try' };
      else arm = { kind: 'loop' };
      const block = { type, arm, lifecycle: arm?.kind === 'init' || arm?.kind === 'navigated' };
      if (type === 'CASE') block.overEvent = /event/i.test(after(s));
      stack.push(block);
      continue;
    }
    if (CLOSES.has(k)) {
      const type = CLOSES.get(k);
      const at = stack.map((b) => b.type).lastIndexOf(type);
      if (at !== -1) stack.length = at;
      continue;
    }
    if (k === 'ELSEIF' && top?.type === 'IF') {
      top.arm = conditionArm(after(s));
      if (top.arm.kind === 'init' || top.arm.kind === 'navigated') top.lifecycle = true;
      continue;
    }
    if (k === 'ELSE' && top?.type === 'IF') {
      // the ELSE of a lifecycle fork is every other roundtrip: an event one
      top.arm = top.lifecycle ? { kind: 'event', names: null } : { kind: 'other' };
      continue;
    }
    if (k === 'WHEN' && top?.type === 'CASE') {
      const toks = s.tokens.slice(1).filter((t) => t.kind !== 'pragma');
      const lits = toks.filter((t) => t.kind === 'literal').map((t) => t.text.slice(1, -1).toUpperCase());
      const onlyLits = toks.every((t) => t.kind === 'literal' || (t.kind === 'word' && t.upper === 'OR'));
      top.arm = !top.overEvent ? { kind: 'other' }
        : { kind: 'event', names: onlyLits && lits.length ? lits : null };
      continue;
    }
    if ((k === 'CATCH' || k === 'CLEANUP') && top?.type === 'TRY') {
      top.arm = { kind: 'other' };
      continue;
    }
    out.push({ statement: s, arms: stack.map((b) => b.arm).filter(Boolean) });
  }
  armsMemo.set(method, out);
  return out;
}

/** The arms the statement of `method` that holds offset `at` runs under
 *  (branchArms( )), or null where no statement holds it. */
export function armsAt(method, src, at) {
  const hit = branchArms(method, src).find(({ statement: s }) => s.start <= at && at < s.end);
  return hit ? hit.arms : null;
}

/** Where the class calls its own method `name`: `name( `, `me->name( `,
 *  `CALL METHOD [me->]name` - not `other->name( )` nor `cls=>name( )`. Each
 *  as { method, offset } of the calling statement's token. */
export function ownCallSites(model, name) {
  const want = String(name).toUpperCase();
  const sites = [];
  for (const method of model.methods) {
    for (const s of method.statements) {
      const t = s.tokens;
      for (let i = 0; i < t.length; i++) {
        if (t[i].kind !== 'word' || t[i].upper !== want) continue;
        const prev = t[i - 1];
        const viaMe = prev?.text === '->' && t[i - 2]?.upper === 'ME';
        if (prev && (prev.text === '->' || prev.text === '=>') && !viaMe) continue;
        const called = t[i + 1]?.text === '(';
        const callMethod = (viaMe ? t[i - 3] : prev)?.upper === 'METHOD' && (viaMe ? t[i - 4] : t[i - 2])?.upper === 'CALL';
        if (called || callMethod) sites.push({ method, offset: t[i].start });
      }
    }
  }
  return sites;
}
