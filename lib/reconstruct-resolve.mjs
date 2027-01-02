/*
 * reconstruct-resolve — the value resolver of the reconstructor: what a name,
 * a template, a COND / SWITCH or a `client->_bind*( )` written in a builder
 * argument stands for, read in its scope (`makeResolver( )`, `bindingOf( )`,
 * `literalBranches( )`), and the readers every part of the reconstructor
 * shares: the assignment target (`assignmentHead( )`, on the tokens of
 * lib/abap-model.mjs), the `me->` fragment (`OWN`) and the unread notes with
 * their offsets (`noteUnread( )`, `unreadNotes( )`).
 *
 * Part of the reconstructor, whose one entry point is `prepareAbap( )` in
 * lib/reconstruct.mjs; it imports no other part of it.
 */
import { parenRegion, topSplit, parseNamedArgs, blankPragmas, blankLiterals, skipLiteral } from './abap.mjs';
import { methodSpans } from './abap-source.mjs';
import { abapModel, statementSpans } from './abap-model.mjs';

export const SKIP = Symbol('skip');
export const up = (s) => s.toUpperCase();

/* WHERE each unread note was written. A note is a string, and the strings
 * are a contract (`notes: string[]`, docs/agents/consumers.md), so the
 * offsets ride beside them on the array itself, index-aligned: `at[i]` is
 * the offset of `notes[i]`. Readers truncate the array to take back what a
 * failed attempt noted (`quietly`, literalBranches) and may push again at the
 * same index, so an entry is trusted only for an index whose note is an
 * unread one - unreadNotes( ) reads them that way.
 *
 * Not every reader knows its offset: a helper body inlined with its
 * parameters substituted, a chain replayed from another class, a body of
 * another class's helper. Those fall back to `site`, the statement of THIS
 * class the replay is in (runStatements( ) keeps it), and inside another
 * class's helper the site is `pinned` to the call - an offset from there is
 * one into the other class's source. */
const UNREAD_AT = Symbol('unreadAt');
const UNREAD_NOTE = /^(?:unresolved|unparsed) /;
export const unreadState = (notes) => (notes[UNREAD_AT] ??= { at: [], site: null, pinned: 0 });
export function noteUnread(notes, text, offset) {
  const st = unreadState(notes);
  notes.push(text);
  st.at[notes.length - 1] = !st.pinned && typeof offset === 'number' ? offset : st.site;
}
/** The unread notes of a reconstruction, in note order, each with the
 *  1-based line and column it was written at in `source` - the shape of
 *  `UnreadNote` (types.d.ts), a contract with the VS Code extension, which
 *  reads it here as well as on the check result. The offsets are into the
 *  scrubbed copy, which keeps every offset; a leading byte-order mark is no
 *  column (as for a finding, findings.mjs positionIn). A note no reader
 *  could place stands at 1:1, and one at or past `limit` - the inherited
 *  text of a composed source - is left out. */
export function unreadNotes(notes, source, limit = Infinity) {
  const at = notes?.[UNREAD_AT]?.at ?? [];
  let starts = null;
  const bom = source.charCodeAt(0) === 0xFEFF;
  const place = (offset) => {
    if (typeof offset !== 'number' || offset < 0 || offset > source.length) return { line: 1, column: 1 };
    if (!starts) {
      starts = [0];
      for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
    }
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid; else hi = mid - 1;
    }
    const shift = bom && lo === 0 && offset > 0 ? 1 : 0;
    return { line: lo + 1, column: offset - starts[lo] + 1 - shift };
  };
  const out = [];
  (notes ?? []).forEach((text, i) => {
    if (!UNREAD_NOTE.test(text)) return;
    const offset = at[i] ?? null;
    // a note in an ancestor's text is that class's own, judged in its file
    if (typeof offset === 'number' && offset >= limit) return;
    out.push({ ...place(offset), text });
  });
  return out;
}

/* `me->mv_type = …` is the write `mv_type = …` is, `me->mo_view->ele( )`
 * the chain `mo_view->ele( )` is: the prefix names the same attribute. Every
 * reader of an assignment target or a handle below accepts it through this
 * one fragment and keys by the bare name. Without it a class in the explicit
 * `me->` style seeded nothing (its enum attribute rendered as "" - a false
 * render error) and a view held in attributes produced no document at all. */
export const OWN = String.raw`(?:me->)?`;
/* an inline declaration in front of a target - `DATA(view) =`, `FINAL(view) =` */
const INLINE = String.raw`(?:(?:DATA|FINAL)\()?`;

/* The target of an assignment, read from the tokens of the shared model
 * (statementSpans( ) of lib/abap-model.mjs) instead of the INLINE/OWN
 * fragments above: `DATA(name) =`, `FINAL(name) =`, `me->name =`,
 * `name =`, and `name &&=` (`concat`). `name` is a plain identifier - a
 * component (`ls-x =`), a field symbol and a `?=` or `+=` are no target
 * here, a keyword in front (`IF x = 1`) is no assignment. `me->` is the
 * one written without blanks, as OWN reads it. Pragmas are no tokens of
 * the head. `eq` is the `=` token: what follows it is the value. */
export const isOp = (t, text) => t?.kind === 'op' && t.text === text;
export function assignmentHead(tokens) {
  const t = tokens.filter((x) => x.kind !== 'pragma');
  let k = 0;
  let inline = false;
  let own = false;
  if (t[0]?.kind === 'word' && (t[0].upper === 'DATA' || t[0].upper === 'FINAL') && isOp(t[1], '(') && t[1].start === t[0].end) {
    inline = true;
    k = 2;
  } else if (t[0]?.kind === 'word' && t[0].upper === 'ME' && isOp(t[1], '->') && t[1].start === t[0].end && t[2]?.start === t[1].end) {
    own = true;
    k = 2;
  }
  const name = t[k++];
  if (name?.kind !== 'word' || !/^\w+$/.test(name.text)) return null;
  if (inline && !isOp(t[k++], ')')) return null;
  let concat = false;
  if (isOp(t[k], '&&') && isOp(t[k + 1], '=') && t[k + 1].start === t[k].end) { concat = true; k++; }
  if (!isOp(t[k], '=')) return null;
  return { name: name.text, inline, own, concat, eq: t[k] };
}

/* What `a( t = … )` does to its value before the XML escaping: the builder's
 * own `escape_literal( )` - the backslash first (UI5 unescapes `\\` back to
 * one in EVERY string property), then the braces, which would otherwise start
 * a binding. Mirrored here so a `t` attribute reconstructs to what the
 * running view carries. */
export const escapeLiteral = (s) => String(s).replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}');

// ---------------------------------------------------------------------------
// Value expressions -> static strings
// ---------------------------------------------------------------------------
/* client->_bind( X ) / _bind_edit( X ), with X a variable or a structure
 * component. The framework turns the ABAP name into the client path itself:
 * `-` becomes `/`, a `me->` prefix drops away, and a leading `/` is added
 * (z2ui5_cl_ui5_srv_bind=>get_client_name). `path = abap_true` asks for the
 * bare path instead of a {binding}. */
const BIND_NAME = /^(?:me->)?\w+(?:-\w+)*$/i;

/* The two boolean constants, however a class spells them - `abap_true` is
 * `ABAP_TRUE` to the compiler. */
export const ABAP_TRUE = /^abap_true$/i;
export const ABAP_FALSE = /^abap_false$/i;
/* A `b =` value the builder renders as `false` for certain: a literal that
 * is not `abap_true` - `abap_false`, `space`, a blank character or string
 * literal - read as the first token, since a named `n =` may follow it. */
export const LITERAL_FALSE = /^(?:abap_false|space|' ?'|` ?`)(?=\s|$)/i;

/* Parameters that leave the binding's SHAPE alone: the client name is still
 * derived from `val`, only the serialization around it changes (which fields
 * are omitted, whether the string is spliced as JSON) or nothing at all
 * (`view` is documented obsolete). The ones NOT listed change what the
 * binding addresses (`switch_default_model` re-roots the model, a custom
 * mapper/filter renames the serialized fields) — a call passing those stays
 * unresolved rather than reconstructed wrong. `tab`/`tab_index` change it
 * too, but computably, so they have their own branch below. */
const BIND_SHAPE_NEUTRAL = new Set(['path', 'view', 'json', 'omit_initial', 'omit_initial_paths']);

/* The CELL form of the same call: the bound value is one ROW of an internal
 * table, written as `val = mt_emp[ 1 ]-picture` with the table in `tab` and
 * the row number in `tab_index` (framework: z2ui5_cl_ui5_srv_bind->main_cell
 * / bind_tab_cell). ABAP counts rows from 1 and the client path from 0, so
 * `tab_index = 1` renders as `{/MT_EMP/0/PICTURE}`.
 *
 * It is reconstructed only when all three agree — `val` reads the table that
 * `tab` names, and the row number is a literal equal to `tab_index`. They
 * cannot disagree in a call that WORKS: the framework identifies the cell by
 * reference and refuses a `val` that is not a component of the addressed row
 * (BINDING_ERROR_TAB_CELL_LEVEL), so a disagreement means the call is broken
 * and a path computed from it would be a guess reported as fact. Anything
 * else about the form (a variable row number, a table read through a helper)
 * stays unresolved, as before.
 *
 * Until this branch existed the whole call fell through to "unresolved value
 * expression dropped" and the ATTRIBUTE left the reconstructed view with it —
 * the same blindness the `omit_initial_paths`/`json` gap caused, and the
 * reason a port could bind a cell and have no gate look at it. */
const BIND_CELL = /^(?:me->)?(\w+)\[\s*(\d+)\s*\]-(\w+)$/i;

/* The same cell over an ASSIGNED row — `val = <emp1>-name`. It is the form a
 * class uses when it is downported (abaplint lowers the component-level
 * `tab[ n ]-comp` to a work-area copy, and the framework then refuses the
 * cell), so it is the spelling the corpus writes, not a variant.
 *
 * Here `val` contributes only the COMPONENT: the table and the row come from
 * `tab` and `tab_index`, which are the two arguments the framework itself
 * resolves the row from. So the path is derived from the explicit arguments
 * either way, and what the cell form above cross-checks — that `val` reads
 * the same table — simply has nothing to check against: where a field symbol
 * points is not decidable from the source. A field symbol pointing into
 * another table is a runtime BINDING_ERROR rather than a wrong path here, and
 * a component the row type does not have resolves to a path the property gate
 * then reports as unknown - which is the gate doing its job, not this
 * guessing. */
const BIND_CELL_FS = /^<\w+>-(\w+)$/;

export function bindingOf(expr) {
  const s = String(expr).trim();
  /* the handle is any word ending in `client`, with or without `me->` - the
   * same reading the event rules apply (clientArrows in abap.mjs): a class
   * that keeps the client in `mo_client`, or writes `me->client`, binds the
   * same way, and its bindings used to be dropped as unresolvable */
  const m = s.match(/^(?:me->)?\w*client->_bind(_edit|_path)?\(/i);
  if (!m) return null;
  const open = m[0].length - 1;
  const { body, end } = parenRegion(s, open);
  if (end !== s.length - 1) return null; // trailing tokens - not a lone bind call
  /* `_bind_path( x )` is `_bind( val = x path = abap_true )` and nothing
   * else - the interface says so and gives it ONE parameter on purpose. So
   * it is the bare path of the one name it is handed, positional or as
   * `val =`, and any other argument makes it a call that does not compile. */
  const pathForm = /^_path$/i.test(m[1] ?? '');
  let name;
  let bare = pathForm;
  let json = false;
  let omit = null;
  if (/^\s*(?:me->)?\w+(?:-\w+)*\s*$/.test(body)) {
    name = body.trim(); // positional: _bind( var )
  } else if (pathForm) {
    const args = parseNamedArgs(body);
    name = args.val;
    if (!name || !BIND_NAME.test(name) || Object.keys(args).length !== 1) return null;
  } else {
    const args = parseNamedArgs(body);
    name = args.val;
    if (!name) return null;
    const cellArgs = args.tab !== undefined || args.tab_index !== undefined;
    if (cellArgs) {
      if (args.tab === undefined || args.tab_index === undefined) return null;
      if (!/^\d+$/.test(args.tab_index)) return null;
      const row = Number(args.tab_index);
      if (row < 1) return null;
      const tab = args.tab.replace(/^me->/i, '');
      if (!/^\w+$/.test(tab)) return null;
      const cell = name.match(BIND_CELL);
      const fsCell = name.match(BIND_CELL_FS);
      let component;
      if (cell) {
        // the table expression names its own row: it must be the row and the
        // table the other two arguments name, or the call cannot work
        if (row !== Number(cell[2]) || tab.toLowerCase() !== cell[1].toLowerCase()) return null;
        component = cell[3];
      } else if (fsCell) {
        component = fsCell[1];
      } else {
        return null;
      }
      // the row index becomes a path segment of its own, so the shared tail
      // below turns it into `/MT_EMP/0/PICTURE` like any other component
      name = `${tab}-${row - 1}-${component}`;
    } else if (!BIND_NAME.test(name)) {
      return null;
    }
    for (const key of Object.keys(args)) {
      if (key === 'val') continue;
      if (cellArgs && (key === 'tab' || key === 'tab_index')) continue;
      if (!BIND_SHAPE_NEUTRAL.has(key)) return null;
    }
    bare = ABAP_TRUE.test(args.path ?? '');
    json = ABAP_TRUE.test(args.json ?? '');
    if (ABAP_TRUE.test(args.omit_initial ?? '')) omit = { all: true, paths: new Set() };
    if (args.omit_initial_paths) {
      // the LITERAL elements of the VALUE #( ) list — a dynamic one simply
      // is not applied, which errs on serializing too much, never too little
      omit ??= { all: false, paths: new Set() };
      for (const p of args.omit_initial_paths.matchAll(/[`']([^`']+)[`']/g)) {
        omit.paths.add(p[1].toUpperCase());
      }
    }
  }
  name = name.replace(/^me->/i, '');
  return {
    root: name.split('-')[0],
    path: `/${name.replace(/-/g, '/').toUpperCase()}`,
    bare,
    json,
    omit,
  };
}

export function makeResolver(content, boundVars, notes, bindMeta = null) {
  /* Set whenever a piece of the expression being resolved could NOT be
   * computed statically - a LOOP variable, a field of a work area, a constant
   * the scan does not carry. The value handed back is then a GUESS: the
   * unresolved piece contributed the empty string, so `|{ col-name }_{ i }|`
   * collapses to "_" for every row and `|\{{ path }/{ i }/TITLE\}|` to
   * "{//TITLE}". Rules that judge the value ITSELF (a duplicate id, a binding
   * path against the model) must not fire on that - the id really is distinct
   * per row and the path really does resolve at runtime. Read right after a
   * resolveExpr( ) call; see applyToken. */
  let unresolvedPiece = false;
  /* Serialization facts per bound root, for the caller: which full paths are
   * json-spliced, and which fields the runtime omits when initial. */
  const noteBind = (bind) => {
    if (!bindMeta) return;
    const key = bind.root.toUpperCase();
    const meta = bindMeta.get(key) ?? { json: new Set(), omitAll: false, omitPaths: new Set() };
    if (bind.json) meta.json.add(bind.path);
    if (bind.omit?.all) meta.omitAll = true;
    for (const p of bind.omit?.paths ?? []) meta.omitPaths.add(p);
    bindMeta.set(key, meta);
  };
  /* An ABAP TEXT FIELD literal - `'abc'`, the form every ABAPer outside this
   * project's house style writes - is of type C, and assigning one to a string
   * drops its trailing blanks. `''` is therefore the empty string, not a
   * blank. A doubled quote inside is one quote. */
  const charLiteral = (raw) => raw.replace(/''/g, "'").replace(/ +$/, '');
  const LIT = String.raw`(?:\`(?:[^\`]|\`\`)*\`|'(?:[^']|'')*')`;
  const litText = (raw) => (raw[0] === '`' ? raw.slice(1, -1).replace(/``/g, '`') : charLiteral(raw.slice(1, -1)));

  /* Literal scalar assignments anywhere in the class, incl. multi-line
   * concatenations of pure literals: var = `a` && `b` && ... .
   *
   * Read per STATEMENT, not by a regex over the whole text: `(?:^|\s)NAME =
   * LIT.` also matched the comparison in `IF mv_x = \`open\`.`, a CHECK, an
   * ELSEIF, and whichever of those came last then became the "value" a
   * template `|{ mv_x }|` resolved to - a wrong id or path in the
   * reconstructed view. A statement that IS the assignment starts with the
   * name; a comparison starts with its keyword. Names are folded to lower
   * case, as every ABAP identifier is. */
  const statements = statementSpans(content);
  /* SCOPES. A name is a variable of the method it is declared in - an inline
   * `DATA( name )`, a `DATA`/`STATICS`/`CONSTANTS` statement in the body, or
   * a parameter of the method - and an attribute of the class everywhere
   * else. A value the class gives a name is recorded for the scope it is
   * written in, and a name used inside a method is read from that method's
   * own writes when it is one of its variables: `DATA(type) = \`Bogus\`` in
   * main( ) says nothing about the `type` parameter of a helper, and two
   * helpers' `DATA(lv_text) = \`…\`` are two variables. Read class-wide, the
   * last literal anywhere won, whichever method it was in. */
  const spans = methodSpans(blankLiterals(content));
  const scopeAt = (at) => {
    if (at === null || at === undefined) return null;
    let lo = 0;
    let hi = spans.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (at < spans[mid].from) hi = mid - 1;
      else if (at >= spans[mid].to) lo = mid + 1;
      else return mid;
    }
    return -1;
  };
  /* every parameter of every method the class declares - and the DEFAULT a
   * parameter declares (`text TYPE string DEFAULT \`Save\``): the value a call
   * that leaves the parameter out passes, so such a call still resolves it
   * (see resolvable / inHelperCall). Read off the shared model of the source
   * (signatures in lib/abap-model.mjs); a later declaration of the same
   * method name replaces an earlier one, as it did when this was a regex. */
  const paramsOf = new Map();
  const defaultsOf = new Map();
  for (const owner of abapModel(content).classes) {
    for (const sig of owner.signatures ?? []) {
      paramsOf.set(sig.name, new Set(sig.params.map((p) => p.name)));
      const defaults = new Map(sig.params.filter((p) => p.default !== undefined).map((p) => [p.name, p.default]));
      if (defaults.size) defaultsOf.set(sig.name, defaults);
    }
  }
  const scopeOf = statements.map((stmt) => scopeAt(stmt.offset + (stmt.text.length - stmt.text.trimStart().length)));
  /* The variables of each method: its parameters, and what its body
   * declares - DATA, STATICS, CONSTANTS, an inline DATA( ) or FINAL( ) - as
   * the shared model reads them (`locals` of a method, lib/abap-model.mjs).
   * A span and a model method are the same METHOD … ENDMETHOD when they
   * start at the same offset. */
  const methodByStart = new Map(abapModel(content).methods.map((m) => [m.start, m]));
  const locals = spans.map((span) => {
    const names = new Set(paramsOf.get(span.name) ?? []);
    for (const local of methodByStart.get(span.from)?.locals ?? []) if (local.kind !== 'field-symbol') names.add(local.name);
    return names;
  });
  const CLASS_SCOPE = -1;
  // a name's own scope where it is used: the method's, if it is a variable of the method
  // `own`: the name was written `me->name`, which is the attribute whatever
  // local of that name the method declares
  const ownerOf = (key, sc, own = false) => (!own && sc !== null && sc >= 0 && locals[sc].has(key.split('-')[0]) ? sc : CLASS_SCOPE);
  const scopedKey = (owner, key) => `${owner}|${key}`;

  /* `literals` is the class-wide reading - the last literal anywhere -
   * kept for a value with no position (a helper body inlined with its
   * arguments substituted); `literalsIn` the same per scope, with the
   * offset of each write. */
  const literals = new Map();
  const literalAt = new Map();
  const literalsIn = new Map();
  const noteLiteral = (i, key, value, own = false) => {
    literals.set(key, value);
    literalAt.set(key, statements[i].offset);
    const k = scopedKey(ownerOf(key, scopeOf[i], own), key);
    if (!literalsIn.has(k)) literalsIn.set(k, []);
    literalsIn.get(k).push({ at: statements[i].offset, value });
  };
  // the value of an assignment that is literals joined by `&&` only
  const literalValue = new RegExp(String.raw`^\s*(${LIT}(?:\s*&&\s*${LIT})*)\s*$`, 'i');
  /* `CONSTANTS name TYPE … VALUE lit.` - also chained, and one level of
   * `BEGIN OF cs … END OF cs` read as `cs-name`: a constant is the one name
   * whose value is certain, and a port keeps its base URL or a status
   * colour in exactly that (`t = c_base_url && \`sample1.jpg\``). */
  const constRe = new RegExp(String.raw`^(\w+)\s+TYPE\s+[\w/=>-]+(?:\s+LENGTH\s+\d+)?\s+VALUE\s+(${LIT})$`, 'i');
  statements.forEach((stmt, i) => {
    const head = stmt.text.match(/^\s*CONSTANTS\b\s*:?/i);
    if (!head) return;
    const scope = [];
    for (const part of topSplit(stmt.text.slice(head[0].length), ',')) {
      // a `##NO_TEXT` after the value is no part of it (blankPragmas)
      const t = blankPragmas(part).trim();
      let m;
      if ((m = t.match(/^BEGIN\s+OF\s+(\w+)$/i))) scope.push(m[1].toLowerCase());
      else if (/^END\s+OF\s+\w+$/i.test(t)) scope.pop();
      else if ((m = t.match(constRe)) && scope.length <= 1) noteLiteral(i, [...scope, m[1].toLowerCase()].join('-'), litText(m[2]));
    }
  });
  /* …and every write that is NOT such a literal, with where it stands: a
   * literal followed by `x &&= \`ept\``, `x = x && …`, `x = to_upper( x )`,
   * a COND, `CONCATENATE … INTO x`, `TRANSLATE x …`, `REPLACE … IN x`,
   * `CLEAR x` is not the value any more. Read without these, the stale
   * literal was the value (`DATA(lv_type) = \`Acc\`. lv_type &&= \`ept\`.`
   * reported `type="Acc"` as an invalid value). The resolver below returns
   * nothing for a literal such a write follows. */
  const overwrites = new Map(); // scoped key -> offsets, ascending
  const overwritesAll = new Map(); // key -> last offset, class-wide
  const noteOverwrite = (i, name, own) => {
    const key = name.toLowerCase();
    const k = scopedKey(ownerOf(key, scopeOf[i], own), key);
    if (!overwrites.has(k)) overwrites.set(k, []);
    overwrites.get(k).push(statements[i].offset);
    overwritesAll.set(key, statements[i].offset);
  };
  const TARGET = String.raw`(me->)?(\w+)`;
  const inPlace = [
    new RegExp(String.raw`^\s*(?:TRANSLATE|CONDENSE|SHIFT|OVERLAY)\s+${TARGET}\b`, 'i'),
    new RegExp(String.raw`^\s*REPLACE\b[\s\S]*?\bIN\s+(?:(?:CHARACTER|BYTE)\s+MODE\s+)?(?!(?:CHARACTER|BYTE|TABLE|SECTION)\b)${TARGET}\b`, 'i'),
    new RegExp(String.raw`^\s*(?:CONCATENATE|MOVE|WRITE)\b[\s\S]*\b(?:INTO|TO)\s+(?:DATA\(\s*)?${TARGET}\b`, 'i'),
  ];
  statements.forEach((stmt, i) => {
    const text = blankPragmas(stmt.text);
    const head = assignmentHead(stmt.tokens);
    const m = head && !head.concat ? text.slice(head.eq.end - stmt.offset).match(literalValue) : null;
    if (m) {
      const joined = [...m[1].matchAll(new RegExp(LIT, 'g'))].map((p) => litText(p[0])).join('');
      noteLiteral(i, head.name.toLowerCase(), joined, head.own);
      return;
    }
    if (head) { noteOverwrite(i, head.name, head.own); return; }
    const code = blankLiterals(text);
    for (const re of inPlace) {
      const t = code.match(re);
      if (t) { noteOverwrite(i, t[2], Boolean(t[1])); return; }
    }
    const clear = code.match(/^\s*(?:CLEAR|FREE)\b\s*:?([\s\S]*)$/i);
    if (clear) {
      for (const el of clear[1].split(',')) {
        const t = el.trim().match(/^(me->)?(\w+)/i);
        if (t) noteOverwrite(i, t[2], Boolean(t[1]));
      }
    }
  });
  /* whether a write that is no literal follows the literal written at
   * `from` - up to `to` (a method's variable: before the use) */
  const overwrittenAfter = (k, from, to) => {
    const at = overwrites.get(k);
    if (!at) return false;
    // the first write past `from` (ascending, so a binary search): is it before `to`?
    let lo = 0;
    for (let hi = at.length - 1; lo <= hi;) {
      const mid = (lo + hi) >> 1;
      if (at[mid] > from) hi = mid - 1; else lo = mid + 1;
    }
    return lo < at.length && at[lo] < to;
  };

  /* A name the class writes exactly ONCE, and that once with a string
   * template (or a `&&` chain of templates, literals and the
   * cl_abap_char_utilities characters - `DATA(line_break) =
   * cl_abap_char_utilities=>newline.`): `DATA(expr) =
   * |\{= $\{ client->_bind( flag ) \} ? 'A' : 'B' \}|.` and then `v = expr` -
   * the way a port spells one expression binding it hands to five controls.
   * The value is the template's, resolved where the name is used, so the
   * attribute is the binding it is at runtime rather than a value dropped as
   * unresolvable (and reported as unchecked). A second write of the name
   * anywhere in the class - another method's local of the same name, a
   * reassignment, `&&=` - makes it a variable again, which stays unresolved. */
  const writes = new Map();
  const templated = new Map();
  const writesIn = new Map();
  const templatedIn = new Map();
  statements.forEach((stmt, i) => {
    const head = assignmentHead(stmt.tokens);
    if (!head) return;
    const key = head.name.toLowerCase();
    const k = scopedKey(ownerOf(key, scopeOf[i], head.own), key);
    writes.set(key, (writes.get(key) ?? 0) + 1);
    writesIn.set(k, (writesIn.get(k) ?? 0) + 1);
    if (head.concat) return;
    const pieces = topSplit(blankPragmas(stmt.text).slice(head.eq.end - stmt.offset).trim(), '&&').map((x) => x.trim());
    if (pieces.every((x) => /^\|[\s\S]*\|$/.test(x) || /^cl_abap_char_utilities=>(?:newline|horizontal_tab|cr_lf\(1\))$/i.test(x)
      || new RegExp(`^${LIT}$`).test(x))) {
      templated.set(key, pieces);
      templatedIn.set(k, { pieces, at: stmt.offset });
    }
  });
  /* …and, read without a position, the name is ONE variable: declared once
   * in the class. A method parameter of the same name (`IMPORTING type TYPE
   * string`) or a local declared in another method is a different variable,
   * which the one template does not describe. Counted over every typed
   * declaration (`name TYPE`, `VALUE( name ) TYPE`, `name LIKE`) and every
   * inline `DATA( name )`. With a position the scopes above decide. */
  const declarations = new Map();
  const declare = (name) => declarations.set(name.toLowerCase(), (declarations.get(name.toLowerCase()) ?? 0) + 1);
  for (const m of content.matchAll(/\b(\w+)(?=(?:\s*\))?\s+(?:TYPE|LIKE)\s)/gi)) declare(m[1]);
  for (const m of content.matchAll(/\bDATA\(\s*(\w+)\s*\)/gi)) declare(m[1]);
  const oneVariable = (key) => writes.get(key) === 1 && (declarations.get(key) ?? 0) <= 1;
  /* where the expression being resolved stands - set by resolveExpr( ), moved
   * to a template's own statement while that template is expanded */
  let useAt = null;
  const expanding = new Set();

  /* a template a name was written with, resolved where it was written - and
   * only WHOLE: a piece the scan cannot compute (`|{ tenths DIV 10 }em|`)
   * would leave a guess (`em`) standing for the name, and a guess on a
   * CSS-typed property is a render error the running view does not have */
  const expand = (key, pieces, at) => {
    const outer = useAt;
    const guessedBefore = unresolvedPiece;
    unresolvedPiece = false;
    expanding.add(key);
    if (at !== null) useAt = at;
    try {
      const parts = pieces.map(resolveOne);
      return parts.every((x) => x !== null) && !unresolvedPiece ? parts.join('') : null;
    } finally {
      expanding.delete(key);
      useAt = outer;
      unresolvedPiece = guessedBefore;
    }
  };

  /* Whether a write at `from` stands in an IF / CASE arm the use at `to` is
   * outside of: the value it gives is then the value of one arm, and another
   * arm - or none - may have run. Good enough for an attribute's value (it is
   * one of the values the view can carry), not for a NAME: `Text` with the
   * attributes written for the `Input` of the other arm is no element of any
   * run (see `oneOfMany`). */
  let armSpans = null;
  const leftArm = (from, to) => {
    if (!armSpans) {
      armSpans = [];
      const open = [];
      for (const stmt of statements) {
        const word = stmt.tokens.find((t) => t.kind !== 'pragma');
        const key = word?.kind === 'word' ? word.upper : '';
        if (key === 'IF' || key === 'CASE') open.push(stmt.offset);
        else if (key === 'ELSEIF' || key === 'ELSE' || key === 'WHEN' || key === 'ENDIF' || key === 'ENDCASE') {
          if (!open.length) continue;
          armSpans.push([open.pop(), stmt.offset]);
          if (!key.startsWith('END')) open.push(stmt.offset);
        }
      }
    }
    return armSpans.some(([a, b]) => from >= a && from < b && !(to >= a && to < b));
  };
  let armValue = false;

  const resolvePiece = (piece) => {
    const p = piece.trim();
    let m;
    if ((m = p.match(/^`((?:[^`]|``)*)`$/s))) return m[1].replace(/``/g, '`');
    if ((m = p.match(/^'((?:[^']|'')*)'$/s))) return charLiteral(m[1]);
    if (/^cl_abap_char_utilities=>newline$/i.test(p)) return '\n';
    if (/^cl_abap_char_utilities=>horizontal_tab$/i.test(p)) return '\t';
    if ((m = p.match(/^cl_abap_char_utilities=>cr_lf\(1\)$/i))) return '\r';
    // a numeric literal is its digits (`v = 20`), not a name to look up
    if (/^-?\d+(?:\.\d+)?$/.test(p)) return p;
    if ((m = p.match(new RegExp(String.raw`^(${OWN})(\w+(?:-\w+)?)$`, 'i')))) {
      const key = m[2].toLowerCase();
      const sc = scopeAt(useAt);
      if (sc === null) {
        if (literals.has(key)) {
          const lastAt = literalAt.get(key);
          return (overwritesAll.get(key) ?? -1) > lastAt || (overwritesAll.get(key.split('-')[0]) ?? -1) > lastAt ? null : literals.get(key);
        }
        if (templated.has(key) && oneVariable(key) && !expanding.has(key)) return expand(key, templated.get(key), null);
        return null;
      }
      const owner = ownerOf(key, sc, Boolean(m[1]));
      const k = scopedKey(owner, key);
      const written = literalsIn.get(k);
      if (written) {
        /* an attribute: the last literal the class gives it, as before. A
         * method's variable: the last one written before this use - one
         * written only after it is not its value here */
        let last = written.length - 1;
        if (owner !== CLASS_SCOPE) {
          let lo = 0;
          last = -1;
          for (let hi = written.length - 1; lo <= hi;) {
            const mid = (lo + hi) >> 1;
            if (written[mid].at < useAt) { last = mid; lo = mid + 1; } else hi = mid - 1;
          }
        }
        if (last >= 0) {
          const until = owner === CLASS_SCOPE ? Infinity : useAt;
          const root = scopedKey(owner, key.split('-')[0]);
          if (overwrittenAfter(k, written[last].at, until) || (root !== k && overwrittenAfter(root, written[last].at, until))) return null;
          if (owner !== CLASS_SCOPE && leftArm(written[last].at, useAt)) armValue = true;
          return written[last].value;
        }
      }
      const tpl = templatedIn.get(k);
      if (tpl && writesIn.get(k) === 1 && (owner === CLASS_SCOPE || tpl.at < useAt) && !expanding.has(k)) return expand(k, tpl.pieces, tpl.at);
      // a parameter of the helper being replayed, never written in it: the
      // value this call passes (see inHelperCall)
      if (owner !== CLASS_SCOPE && !writesIn.has(k)) {
        for (let f = frames.length - 1; f >= 0; f--) {
          if (frames[f].scope === owner) return frames[f].values.get(key) ?? null;
        }
      }
      return null;
    }
    return null;
  };

  const resolveSub = (sub) => {
    const s = sub.trim();
    let m;
    const bind = bindingOf(s);
    if (bind) {
      boundVars.add(bind.root);
      noteBind(bind);
      return bind.bare ? bind.path : `{${bind.path}}`;
    }
    if (/^-?\d+(\.\d+)?$/.test(s)) return s;
    const lit = resolvePiece(s);
    if (lit !== null) return lit;
    noteUnread(notes, `unresolved template expression: { ${s.slice(0, 60)} }`, useAt);
    unresolvedPiece = true;
    return '';
  };

  /* What `\\x` inside a string template MEANS. The transpiler settles it: it
   * emits the template body verbatim into a JavaScript backtick literal
   * (@abaplint/transpiler StringTemplateTranspiler escapes only the backtick),
   * so the browser reads the escape with JavaScript's rules - and `|\\n|` is a
   * NEWLINE in the running app, which is exactly what the corpus uses it for
   * (`… && |\\n| && …` between the lines of a message box). Dropping the
   * backslash and keeping the letter turned one documented type binding into
   * `{ type : "…",n path:"…" }`, which UI5 refuses to parse - a render error
   * reported against an example that runs. Everything outside this set keeps
   * the old behaviour, which is also JavaScript's: `\\|`, `\\{`, `\\}` and `\\\\`
   * are the character itself. */
  const TEMPLATE_ESCAPES = { n: '\n', r: '\r', t: '\t' };
  const resolveTemplate = (tpl) => {
    // tpl includes the surrounding pipes
    let out = '';
    for (let i = 1; i < tpl.length - 1; i++) {
      const c = tpl[i];
      if (c === '\\') {
        const esc = tpl[++i];
        out += TEMPLATE_ESCAPES[esc] ?? esc ?? '';
        continue;
      }
      if (c === '{') {
        let depth = 1;
        let j = i + 1;
        for (; j < tpl.length && depth; j++) {
          // a brace in a literal of the expression is text: `|{ `{` }/X{ `}` }|`
          if (tpl[j] === '`' || tpl[j] === "'" || tpl[j] === '|') j = skipLiteral(tpl, j) - 1;
          else if (tpl[j] === '{') depth++;
          else if (tpl[j] === '}') depth--;
        }
        out += resolveSub(tpl.slice(i + 1, j - 1));
        i = j - 1;
        continue;
      }
      out += c;
    }
    return out;
  };

  // one chain piece: a template, a _bind form, or a plain literal.
  // Returns null when the piece cannot be resolved statically.
  const resolveOne = (piece) => {
    const s = piece.trim();
    let m;
    if (/^\|/.test(s)) return resolveTemplate(s);
    const bind = bindingOf(s);
    if (bind) {
      boundVars.add(bind.root);
      noteBind(bind);
      return bind.bare ? bind.path : `{${bind.path}}`;
    }
    return resolvePiece(s);
  };

  /* HELPER PARAMETERS. A void helper the replay enters (`add_row( page = page
   * text = \`Save\` )`) writes its parameter where the view needs a value
   * (`v = text`), and a parameter is the caller's - read on its own it stays
   * unresolved, dropped from the document with the rules that would judge it.
   * During the replay of ONE call the caller is known, so the parameter is
   * the value that call passes, resolved where the call stands (a forwarded
   * parameter through the frame of the helper it is forwarded from) - but
   * only when EVERY call of the helper in the class passes a value that
   * resolves: a call whose arguments are not read here (a `CALL METHOD`),
   * or an argument computed at runtime, says the parameter is a
   * variable after all, and a document showing one caller's value would be
   * judged as if it were the only one. A parameter the helper writes itself
   * stays its own. */
  const frames = []; // [{ scope, values: Map(param -> value) }], innermost last
  const spanIndex = new Map();
  spans.forEach((sp, i) => { if (!spanIndex.has(sp.name)) spanIndex.set(sp.name, i); });
  const spanOf = (method) => spanIndex.get(method) ?? -1;
  const callCode = blankLiterals(content);
  const quietly = (fn) => {
    const outerAt = useAt;
    const outerGuess = unresolvedPiece;
    const n = notes.length;
    try { return fn(); } finally {
      notes.length = n;
      useAt = outerAt;
      unresolvedPiece = outerGuess;
    }
  };
  // every call of `method` in the class: its argument list and position, or
  // null when one of them is a shape the replay does not enter
  /* Read in ONE pass over the class, for every name at once: a regex per
   * helper over the whole class made a class of 2,000 helpers quadratic.
   * `me->name(` and - a static method - `<own class>=>name(` are the calls
   * the replay enters now as well; a `CALL METHOD name` still is a shape
   * whose arguments are read nowhere here, so it leaves the parameter a
   * variable. */
  let callIndex = null;
  const indexCalls = () => {
    const byName = new Map();
    const callMethod = new Set();
    for (const m of callCode.matchAll(/\bCALL\s+METHOD\s+(?:me\s*->\s*)?(\w+)\b/gi)) callMethod.add(m[1].toLowerCase());
    // [\w/]+ only: nothing in the name is special in a RegExp, `/` included
    const own = content.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b/i)?.[1];
    const re = new RegExp(`(\\bme\\s*->\\s*|${own ? `(?<![\\w/])${own}\\s*=>\\s*|` : ''}(?<![\\w>~=-]))(\\w+)\\b\\s*\\(`, 'gi');
    for (const m of callCode.matchAll(re)) {
      const name = m[2].toLowerCase();
      const open = m.index + m[0].length - 1;
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push({ at: m.index + m[1].length, open });
    }
    return { byName, callMethod };
  };
  const callsMemo = new Map();
  const callsOf = (method) => {
    if (callsMemo.has(method)) return callsMemo.get(method);
    callIndex ??= indexCalls();
    const name = method.replace(/[^\w]/g, '').toLowerCase();
    const calls = callIndex.callMethod.has(name) ? null
      : (callIndex.byName.get(name) ?? []).map(({ at, open }) => ({ at, args: parseNamedArgs(withoutCallKeywords(parenRegion(content, open).body ?? '')) }));
    callsMemo.set(method, calls);
    return calls;
  };
  const resolvableMemo = new Map();
  const resolvable = (method, param, guard = new Set()) => {
    const key = `${method}|${param}`;
    if (resolvableMemo.has(key)) return resolvableMemo.get(key);
    if (guard.has(key)) return false;
    guard.add(key);
    const calls = callsOf(method);
    const ok = Boolean(calls?.length) && calls.every((call) => {
      const arg = call.args[param]?.trim() ?? defaultsOf.get(method)?.get(param);
      if (!arg) return false;
      const sc = scopeAt(call.at);
      const caller = sc >= 0 ? spans[sc].name : null;
      // a parameter of the calling method, handed on as it is
      if (/^\w+$/.test(arg) && caller && paramsOf.get(caller)?.has(arg.toLowerCase())
        && !writesIn.has(scopedKey(sc, arg.toLowerCase()))) {
        return resolvable(caller, arg.toLowerCase(), guard);
      }
      // read with no call in progress, so the answer is one per parameter
      const outer = frames.splice(0);
      try {
        return quietly(() => {
          const v = resolveExpr(arg, call.at);
          return v !== SKIP && !unresolvedPiece;
        });
      } finally {
        frames.push(...outer);
      }
    });
    guard.delete(key);
    resolvableMemo.set(key, ok);
    return ok;
  };
  /* Run `fn` - the replay of `method`'s body - with its parameters bound to
   * the values the call at `at` passes (`args`, as parseNamedArgs reads
   * them). The replay's one entry into the frames. */
  const inHelperCall = (method, args, at, fn) => {
    const scope = spanOf(method);
    const values = new Map();
    const omitted = new Set(); // neither passed nor defaulted: initial in this call
    if (scope >= 0) {
      for (const param of paramsOf.get(method) ?? []) {
        const arg = args[param] ?? defaultsOf.get(method)?.get(param);
        if (arg === undefined) omitted.add(param);
        if (arg === undefined || !resolvable(method, param)) continue;
        const v = quietly(() => {
          const r = resolveExpr(arg, at);
          return r === SKIP || unresolvedPiece ? null : r;
        });
        if (v !== null) values.set(param, v);
      }
    }
    frames.push({ scope, values, omitted });
    try { return fn(); } finally { frames.pop(); }
  };

  function resolveExpr(expr, at = null) {
    unresolvedPiece = false;
    armValue = false;
    useAt = at;
    const e = blankPragmas(expr).trim();
    // Keep event handlers as a resolvable stub reference (.eB() resolves
    // against the harness stub controller) instead of dropping them, so UI5
    // future mode still validates the event NAME against the control — this is
    // what catches an event declared on the wrong control.
    /* `follow_up_action( )` belongs here too: since it gained a RETURNING
     * parameter it is `_event_client( )` in the same position - the wire form
     * written INTO a view attribute - and the rename made it the spelling the
     * corpora use. Without it such a handler resolved to nothing and was
     * dropped from the reconstructed view, so every rule that judges an event
     * wire (the event NAME against the control, event-on-disabled-control,
     * event parameters) simply stopped seeing it. */
    /* `_event_nav_app_leave( )` is the handler expression that LEAVES the app
     * on press (a Page's navButtonPress, a Cancel button) - an event wire like
     * `_event( )` whose action is fixed by the framework, so it raises no
     * event the class has to handle, but it is a handler on the attribute all
     * the same. */
    if (/client->_event\b|client->_event_client\b|client->_event_nav_app_leave\b|client->follow_up_action\b/i.test(e)) return '.eB()';
    // split any && chain FIRST (topSplit is template-aware, so a && inside a
    // |...| template — e.g. an expression binding — never splits)
    const pieces = topSplit(e, '&&').map(resolveOne);
    if (pieces.length && pieces.every((p) => p !== null)) return pieces.join('');
    noteUnread(notes, `unresolved value expression dropped: ${e.slice(0, 70)}`, at);
    return SKIP;
  }
  /* Whether the LAST resolveExpr( ) call had to guess at part of its value. */
  Object.defineProperty(resolveExpr, 'guessed', { get: () => unresolvedPiece });
  /* Whether it read a variable whose last write stands in an IF / CASE arm
   * that was left before the use: one of several values it may hold. */
  Object.defineProperty(resolveExpr, 'oneOfMany', { get: () => armValue });
  resolveExpr.inHelperCall = inHelperCall;
  /* Whether `name` is a parameter the call being replayed leaves out, and the
   * DEFAULT a parameter declares. An omitted one resolves to nothing as a
   * VALUE - a body often writes the attribute only where it was passed, and
   * the replay runs both arms - and the reader of a namespace asks here. */
  resolveExpr.omitted = (name) => Boolean(frames[frames.length - 1]?.omitted?.has(name.toLowerCase()));
  resolveExpr.defaultOf = (method, param) => defaultsOf.get(method)?.get(param);
  return resolveExpr;
}

/* The values a conditional expression can take, when every one is written
 * out: `COND #( WHEN … THEN r1 [WHEN … THEN r2] ELSE r3 )` and `SWITCH #( x
 * WHEN … THEN r1 … ELSE r3 )` (any type in place of `#`) whose every result
 * resolves the way a plain value does - a literal, a `&&` chain of them, a
 * name the class assigns one literal, a nested conditional of
 * the same shape - and is not a guess. A branch that raises (`THEN THROW
 * …`) yields nothing and is left out. Null for anything else: no `ELSE` (the
 * initial value is then one of the values too), a `LET … IN`, a result that
 * does not resolve. The notes a failed attempt wrote are taken back - the
 * caller has already noted the whole expression. */
const COND_HEAD = /^(?:COND|SWITCH)\s+[\w#\/~=>-]+\s*\(/i;
const BRANCH_WORD = /(?<![\w-])(WHEN|THEN|ELSE|LET)(?![\w-])/gi;
export function literalBranches(expr, resolveExpr, notes, depth = 0, at = null) {
  const e = blankPragmas(String(expr)).trim();
  const head = e.match(COND_HEAD);
  if (!head || depth > 4) return null;
  const { body, end } = parenRegion(e, head[0].length - 1);
  if (e.slice(end + 1).trim()) return null; // `COND #( … ) && \`x\``
  // the keywords at the top level of the body, outside literals and parens
  const blank = blankLiterals(body);
  const words = [];
  let level = 0;
  let last = 0;
  BRANCH_WORD.lastIndex = 0;
  for (let m = BRANCH_WORD.exec(blank); m; m = BRANCH_WORD.exec(blank)) {
    for (let i = last; i < m.index; i++) {
      if (blank[i] === '(') level++;
      else if (blank[i] === ')') level--;
    }
    last = m.index;
    if (level === 0) words.push({ word: m[1].toUpperCase(), at: m.index, after: m.index + m[0].length });
  }
  if (words.some((w) => w.word === 'LET')) return null;
  /* No `ELSE`: when no WHEN matches, the result is the INITIAL value of the
   * result type - the empty string for every type a view attribute takes.
   * The literal branches are judged as before, and the result carries
   * `noElse` so a rule can name the missing branch (an enum-typed property
   * refuses "" and takes the view down - enum-cond-without-else). Only at
   * the top level: a nested conditional without ELSE stays unjudged. */
  const noElse = !words.some((w) => w.word === 'ELSE');
  if (noElse && depth > 0) return null;
  const mark = notes.length;
  const values = [];
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    if (w.word !== 'THEN' && w.word !== 'ELSE') continue;
    const result = body.slice(w.after, k + 1 < words.length ? words[k + 1].at : body.length).trim();
    if (/^THROW(?![\w-])/i.test(result)) continue;
    const nested = COND_HEAD.test(result) ? literalBranches(result, resolveExpr, notes, depth + 1, at) : null;
    if (nested) { values.push(...nested); continue; }
    const v = result ? resolveExpr(result, at) : SKIP;
    if (v === SKIP || resolveExpr.guessed) { notes.length = mark; return null; }
    values.push(v);
  }
  notes.length = mark;
  if (!values.length) return null;
  const out = [...new Set(values)];
  if (noElse) out.noElse = true;
  return out;
}

/* An argument list with its parameter-kind keywords blanked (offsets kept):
 * `EXPORTING a = x CHANGING b = y` reads as `a = x` and `b = y`, where the
 * keyword would otherwise trail the value before it (`x CHANGING`). */
export function withoutCallKeywords(argBody) {
  const code = blankLiterals(argBody);
  let out = argBody;
  for (const k of code.matchAll(/(?<![\w>-])(?:EXPORTING|IMPORTING|CHANGING|RECEIVING|EXCEPTIONS)(?![\w-])/gi)) {
    out = out.slice(0, k.index) + ' '.repeat(k[0].length) + out.slice(k.index + k[0].length);
  }
  return out;
}
