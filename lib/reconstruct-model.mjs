/*
 * reconstruct-model — the model derivation of the reconstructor: the types
 * and declarations of a class (`declaredTypesOf( )`, `declarationElements( )`,
 * `parseData( )`) and the typed mock JSON model a view is rendered and
 * judged against (`deriveModel( )`), with its seeds - the literal each
 * attribute is given, on the whole class and on the start path
 * (`scalarSeeds( )`, `unconditionalSeeds( )`).
 *
 * Part of the reconstructor, whose one entry point is `prepareAbap( )` in
 * lib/reconstruct.mjs; it builds on lib/reconstruct-resolve.mjs.
 */
import { scrub, parenRegion, topSplit, skipWs, wordEnd, ciAt, blankPragmas, blankLiterals } from './abap.mjs';
import { initPath } from './abap-source.mjs';
import { abapModel, elementsOf, findWords, statementSpans } from './abap-model.mjs';
import { ABAP_TRUE, ABAP_FALSE, SKIP, up, literalBranches, assignmentHead } from './reconstruct-resolve.mjs';

// ---------------------------------------------------------------------------
// Mock model from TYPES / DATA / model_init seeds
// ---------------------------------------------------------------------------
/* `int4` and the timestamps are DDIC types (DDIC_SCALAR below) of a numeric
 * built-in: the framework hands them to the frontend as numbers, like `i`. */
const NUMERIC = /^(i|int1|int2|int4|int8|f|p|decfloat16|decfloat34|timestamp|timestampl|tzntstmps|tzntstmpl)\b/i;

/* The two literal forms a seed can be written in, as one alternation - and
 * what each of them MEANS. A backtick string literal is its content with `` for
 * one backtick; a '…' TEXT FIELD literal is of type C, so '' is one quote and
 * assigning it to a string drops the trailing blanks (which makes '' the empty
 * string, not a blank). Only the backtick form was recognized here, so a table
 * seeded the way most ABAP is written derived an EMPTY model - and the render
 * preview, the binding-path rules and the property gate all judged a screen
 * with no data behind it. */
const LITERAL = String.raw`(?:\`(?:[^\`]|\`\`)*\`|'(?:[^']|'')*')`;
/* A |…| string template as a seed VALUE. Without an interpolation it is a
 * literal like any other (`descr = |Price (net)|`); with one its value is a
 * runtime matter and the field keeps its default. Either way it has to be
 * RECOGNISED: a template the row scanner did not know as a string had its
 * parentheses counted as structure, which closed the row early and dropped
 * the row after it from the model altogether. */
const TEMPLATE = String.raw`\|(?:[^|\\]|\\.)*\|`;
const SEED_LITERAL = `(?:${LITERAL}|${TEMPLATE})`;
const isLiteral = (raw) => raw.startsWith('`') || raw.startsWith("'");
const isTemplate = (raw) => raw.startsWith('|');
/* the head of a parenthesised seed value, up to and including its `(`:
 * `COND #(`, `SWITCH #(`, `CONV string(`, `lines(`, `me->get(`, `(` */
const SEED_CALL = String.raw`(?:(?:\w+(?:->|=>))*\w+(?:\s+[\w#\/~=>-]+)?\s*)?\(`;
/* The resolver literalBranches( ) reads a seed's branches with: a literal or
 * a `&&` chain of literals, a template without interpolation, the two
 * booleans, a number - the forms a seed is written in, nothing read from the
 * class. Everything else is a runtime value (SKIP), and nothing is a guess. */
function seedResolver(expr) {
  const pieces = topSplit(String(expr).trim(), '&&').map((x) => x.trim());
  if (pieces.length === 1) {
    const x = pieces[0];
    if (ABAP_TRUE.test(x)) return true;
    if (ABAP_FALSE.test(x)) return false;
    if (/^-?\d+(?:\.\d+)?$/.test(x)) return Number(x);
  }
  let out = '';
  for (const x of pieces) {
    if (isLiteral(x) && new RegExp(`^${LITERAL}$`).test(x)) out += literalText(x);
    else if (isTemplate(x) && new RegExp(`^${TEMPLATE}$`).test(x) && templateText(x) !== null) out += templateText(x);
    else return SKIP;
  }
  return out;
}
seedResolver.guessed = false;
/* the template's text, or null when an interpolation makes it a runtime value */
function templateText(raw) {
  let out = '';
  for (let i = 1; i < raw.length - 1; i++) {
    const c = raw[i];
    if (c === '\\') { const e = raw[++i]; out += { n: '\n', r: '\r', t: '\t' }[e] ?? e ?? ''; continue; }
    if (c === '{') return null;
    out += c;
  }
  return out;
}
/* `n = \u0060Page\u0060` and `n = 'Page'` name the same control: the builder takes a
 * `string` and both forms convert to one - nameOf( ) reads both, and a
 * constant through the resolver. */
const literalText = (raw) => (raw[0] === '`'
  ? raw.slice(1, -1).replace(/``/g, '`')
  : raw.slice(1, -1).replace(/''/g, "'").replace(/ +$/, ''));

/* The fields of one structure body: `name TYPE type`, then optionally
 * `LENGTH n`, `DECIMALS n`, `VALUE …` and `READ-ONLY`, up to a comma or a
 * period. What the regex
 *
 *   /(\w+)\s+TYPE\s+([\w~ ]+?(?:=>[\w~]+)?)\s*(?:LENGTH\s+\d+)?\s*(?:DECIMALS\s+\d+)?\s*
 *    (?:VALUE\s+(?:IS INITIAL|`(?:[^`]|``)*`|'(?:[^']|'')*'|abap_true|abap_false|-?\d+(?:\.\d+)?))?
 *    \s*(?:READ-ONLY\s*)?[,.]/gi
 *
 * matched, as match-shaped objects (`index`, `[1]` the name, `[2]` the type as
 * written), read by hand: the regex restarted inside every long word, and it
 * shared the blanks of a type no comma closes out between the lazy type and
 * the `\s*` after it in every way there is (CodeQL js/polynomial-redos).
 *
 * Its reading is kept to the letter, quirks included. The type is the
 * SHORTEST run of word characters, `~` and spaces - with one `=>name` at its
 * end, as long a name as the rest still follows - after which the rest
 * parses: `c LENGTH 10` types `c`, `ref to data` stays whole, `a TYPE b c
 * TYPE d,` is ONE field `a` of type `b c TYPE d`, and a type word that ends
 * in a keyword splits (`zvalue 5,` is type `z` with the value 5). When the
 * type cannot start where the blanks after TYPE end, it may begin with the
 * last space among them (`a TYPE  ,` is a field of type ` `). A number whose
 * fraction the rest does not follow ends at its own period. */
function fieldMatches(s) {
  const n = s.length;
  const isDigit = (c) => c >= '0' && c <= '9';
  const digitsEnd = (i) => { while (i < n && isDigit(s[i])) i++; return i; };
  /* `-` is a type character too: `gname TYPE seqg3-gname` types a component
   * by the component of another structure - the usual way to type a row
   * after a DDIC structure the linter cannot see. Without it the field
   * matched nothing, was dropped from the row, and every binding to it was
   * "the rows have no such field" on a field declared two lines above
   * (lock-manager, nine warnings on {GNAME} … {GCLIENT}). A `-` never
   * follows the type otherwise: a negative VALUE stands after its keyword,
   * and the type is the shortest run the rest parses after. */
  /* `/` too: a namespaced type (`lgnum TYPE /scwm/lgnum`) dropped the field
   * the same way - every binding to it "no such field" (an EWM app suite,
   * 2026-11-25). */
  const isType = (c) => c === ' ' || c === '~' || c === '-' || c === '/' || /\w/.test(c ?? '');
  const nameEnd = (i) => { while (i < n && (s[i] === '~' || /\w/.test(s[i]))) i++; return i; };
  // `\s*(?:READ-ONLY\s*)?[,.]` from i: the offset after the comma or period, or -1
  const close = (i) => {
    i = skipWs(s, i);
    if (ciAt(s, i, 'read-only')) i = skipWs(s, i + 9);
    return s[i] === ',' || s[i] === '.' ? i + 1 : -1;
  };
  // a `…` or '…' literal from its opening delimiter, a doubled one inside it
  // kept: the offset after it, or -1 when it is never closed
  const literalEnd = (i) => {
    for (let k = i + 1; k < n; k++) {
      if (s[k] !== s[i]) continue;
      if (s[k + 1] === s[i]) { k++; continue; }
      return k + 1;
    }
    return -1;
  };
  // the value after `VALUE `, its alternatives in the regex's order - no two
  // of them start alike, so the first that fits is the only one
  const valueClose = (i) => {
    if (ciAt(s, i, 'is initial')) return close(i + 10);
    if (s[i] === '`' || s[i] === "'") { const e = literalEnd(i); return e < 0 ? -1 : close(e); }
    if (ciAt(s, i, 'abap_true')) return close(i + 9);
    if (ciAt(s, i, 'abap_false')) return close(i + 10);
    const from = s[i] === '-' ? i + 1 : i;
    const int = digitsEnd(from);
    if (int === from) return -1;
    if (s[int] === '.' && isDigit(s[int + 1])) {
      const e = close(digitsEnd(int + 1));
      return e >= 0 ? e : int + 1;
    }
    return close(int);
  };
  // everything after the type, from i: the offset after the comma or period,
  // or -1. Each clause is told by its first letter, so none of them can be
  // skipped once its keyword stands there.
  const tails = new Map();
  const tail = (i) => {
    i = skipWs(s, i);
    if (!tails.has(i)) {
      let at = i;
      let e;
      for (const kw of ['length', 'decimals']) {
        if (e !== undefined || !ciAt(s, at, kw)) continue;
        const d = skipWs(s, at + kw.length);
        const end = digitsEnd(d);
        if (d === at + kw.length || end === d) e = -1;
        else at = skipWs(s, end);
      }
      if (e === undefined && ciAt(s, at, 'value')) {
        const v = skipWs(s, at + 5);
        e = v === at + 5 ? -1 : valueClose(v);
      }
      tails.set(i, e ?? close(at));
    }
    return tails.get(i);
  };
  // the type ending at p: `=>name` first, longest name first, then p itself
  const endsAt = (p) => {
    if (s[p] === '=' && s[p + 1] === '>') {
      for (let q = nameEnd(p + 2); q > p + 2; q--) {
        const e = tail(q);
        if (e >= 0) return { p, tEnd: q, end: e };
      }
    }
    const e = tail(p);
    return e >= 0 ? { p, tEnd: p, end: e } : null;
  };
  // the shortest type from t0 inside its run of type characters, the search
  // kept per run: a later field in the same run starts it where it stopped
  let run = { from: -1, to: -1 };
  let scan = null;
  const shortest = (t0) => {
    if (t0 < run.from || t0 >= run.to) {
      let to = t0;
      while (to < n && isType(s[to])) to++;
      run = { from: t0, to };
    }
    if (run.to === t0) return null;
    if (scan && scan.to === run.to && scan.from <= t0 + 1 && (!scan.hit || t0 + 1 <= scan.hit.p)) return scan.hit;
    let hit = null;
    for (let p = t0 + 1; p <= run.to;) {
      if (s[p] === ' ') {
        // the rest parses alike from every space of a run: from its end
        const e = tail(p);
        if (e >= 0) { hit = { p, tEnd: p, end: e }; break; }
        while (s[p] === ' ') p++;
        continue;
      }
      hit = endsAt(p);
      if (hit) break;
      p++;
    }
    scan = { from: t0 + 1, to: run.to, hit };
    return hit;
  };
  const out = [];
  let last = 0;
  for (const w of s.matchAll(/\w+/g)) {
    if (w.index < last) continue;
    const kw = skipWs(s, w.index + w[0].length);
    if (kw === w.index + w[0].length || !ciAt(s, kw, 'type')) continue;
    const b = kw + 4;
    const t0 = skipWs(s, b);
    if (t0 === b) continue;
    let hit = shortest(t0);
    let from = t0;
    if (!hit) {
      // `\s+` after TYPE gives back blanks down to one: the type may then
      // begin with the last space among them
      let k = t0 - 1;
      while (k > b && s[k] !== ' ') k--;
      if (k > b) {
        from = k;
        if (k === t0 - 1) hit = endsAt(t0);
        else {
          const e = tail(t0);
          hit = e >= 0 ? { p: k + 1, tEnd: k + 1, end: e } : null;
        }
      }
    }
    if (!hit) continue;
    out.push({ index: w.index, 1: w[0], 2: s.slice(from, hit.tEnd) });
    last = hit.end;
  }
  return out;
}
/* a field as the matcher read it, with the type folded to lower case - every
 * type and structure name in this module is looked up that way */
const fieldOf = (f) => ({ name: f[1], type: f[2].trim().toLowerCase() });

/* A structure declared INSIDE another one:
 *
 *   BEGIN OF ty_s_row,
 *     id TYPE string,
 *     BEGIN OF s_details,
 *       create_date TYPE d,
 *     END OF s_details,
 *   END OF ty_s_row.
 *
 * `s_details` names no TYPE, so the field matcher below cannot see it and the
 * whole subtree used to be dropped - every path through it
 * ({S_DETAILS/CREATE_DATE}) then read as a path the model does not have, which
 * is a warning on correct code and no way to act on it. ABAP nests these
 * freely and the sample corpora do.
 *
 * Each nested block is lifted into a structure of its own and left behind as a
 * field naming it. The name it is filed under is generated, not derived: ABAP
 * lets the SAME name repeat at every level (sample 138 nests seven `ms_data2`
 * inside one another), so a name built from parent + child would have each
 * level overwrite the one below and only the innermost would survive. Nothing
 * outside reads these names, they only have to be unique and to be spelled
 * with characters a type name may carry, so the field matcher accepts the
 * field that names them. Innermost first, so a block nested two deep is lifted
 * before the block containing it. The counter is per parse, not per module, so
 * the same source always produces the same names. */
function liftNested(body, structs, seq) {
  const INNERMOST = /BEGIN OF (\w+)(?:\s+READ-ONLY)?\s*,((?:(?!BEGIN OF )[\s\S])*?)END OF \1\s*,/i;
  let out = body;
  for (let m = INNERMOST.exec(out); m; m = INNERMOST.exec(out)) {
    const key = `nested__${seq.n++}`;
    structs.set(key, fieldMatches(m[2]).map(fieldOf));
    out = `${out.slice(0, m.index)}${m[1]} TYPE ${key},${out.slice(m.index + m[0].length)}`;
  }
  return out;
}

/* The BEGIN OF … END OF blocks of a source, in either statement form, as
 * match-shaped objects (`[1]` the name, `[2]` the body):
 *
 *   ','  `BEGIN OF name [READ-ONLY], … END OF name` - what
 *        /BEGIN OF (\w+)(?:\s+READ-ONLY)?\s*,([\s\S]*?)END OF \1\b/gi matched
 *   '.'  `BEGIN OF name. … [DATA] END OF name.` - what
 *        /BEGIN OF (\w+)\s*\.([\s\S]*?)(?:DATA\s+)?END OF \1\s*\./gi matched
 *
 * Each BEGIN takes the first END of its own name (any case) after its comma
 * or period, and a BEGIN inside a block already taken belongs to that block.
 * The lazy body with its backreference found the same, but searched the rest
 * of the source again from every BEGIN whose END never came; the markers are
 * paired in one pass instead, as collapseInlineStructures in abap-rules.mjs
 * does. The name is read after each marker, not by it: `END OF BEGIN OF x`
 * holds two. */
function structureBlocks(content, form) {
  const marks = [];
  for (const k of content.matchAll(/(BEGIN|END) OF /gi)) {
    const at = k.index + k[0].length;
    const end = wordEnd(content, at);
    if (end > at) marks.push({ begin: k[1].toUpperCase() === 'BEGIN', index: k.index, name: content.slice(at, end), nameEnd: end });
  }
  const ends = new Map();
  for (const m of marks) {
    if (m.begin) continue;
    const close = { at: m.index, dataAt: -1, to: m.nameEnd };
    if (form === '.') {
      const dot = skipWs(content, m.nameEnd);
      if (content[dot] !== '.') continue;
      close.to = dot + 1;
      // `DATA END OF name.`: the body stops before the DATA
      let ws = m.index;
      while (ws > 0 && /\s/.test(content[ws - 1])) ws--;
      if (ws < m.index && ciAt(content, ws - 4, 'data')) close.dataAt = ws - 4;
    }
    const key = m.name.toLowerCase();
    if (!ends.has(key)) ends.set(key, { list: [], next: 0 });
    ends.get(key).list.push(close);
  }
  const blocks = [];
  let done = 0;
  for (const m of marks) {
    if (!m.begin || m.index < done) continue;
    let at = skipWs(content, m.nameEnd);
    if (form === ',' && at > m.nameEnd && ciAt(content, at, 'read-only')) at = skipWs(content, at + 9);
    if (content[at] !== form) continue;
    const bodyAt = at + 1;
    const e = ends.get(m.name.toLowerCase());
    if (!e) continue;
    while (e.next < e.list.length && e.list[e.next].at < bodyAt) e.next++;
    if (e.next === e.list.length) continue;
    const close = e.list[e.next];
    blocks.push({ index: m.index, 1: m.name, 2: content.slice(bodyAt, close.dataAt >= bodyAt ? close.dataAt : close.at) });
    done = close.to;
  }
  return blocks;
}

function parseTypes(content, classIndex = null) {
  const structs = new Map(); // ty_s_x -> [{name, type}]
  const seq = { n: 0 };      // names for lifted nested structures - see liftNested
  /* `READ-ONLY` may sit between the name and the comma - an inline
   * `DATA: BEGIN OF error READ-ONLY, … END OF error.` is a structure like any
   * other, and without it every binding path through such a field reads as
   * "the model has no such path" (see parseData). */
  /* The END's name is compared whole (structureBlocks; the regex had `\b`
   * after its backreference), or the body stops at the wrong END:
   * `BEGIN OF ms_data, BEGIN OF ms_data2, … END OF ms_data2, … END OF ms_data.`
   * has `END OF ms_data` as a PREFIX of `END OF ms_data2`, so without it the
   * outer structure ends at the inner one's close and keeps only the fields
   * written after it. */
  for (const m of structureBlocks(content, ',')) {
    // the type may be qualified (z2ui5_cl_x=>ty_t_y, if_x~ty_z) - dropping
    // such a field would make every binding path through it look wrong
    /* An inline structure carries per-field defaults (`type TYPE string VALUE
     * \`None\`,`, `text TYPE string VALUE IS INITIAL,`), which a named TYPES
     * block cannot. Without the VALUE tail the whole field is dropped and the
     * path through it reads as unknown. */
    const body = liftNested(m[2], structs, seq);
    structs.set(m[1].toLowerCase(), fieldMatches(body).map(fieldOf));
  }
  /* The PERIOD-terminated form:
   *
   *   DATA BEGIN OF ms_struc2.
   *     INCLUDE TYPE ty_s_struc.
   *     INCLUDE TYPE ty_s_struc_incl.
   *   DATA END OF ms_struc2.
   *
   * It is a different statement, not a spelling variant - and it is the only
   * one that can carry `INCLUDE TYPE`, which is how ABAP reuses a structure.
   * The included fields land FLAT (`ms_struc2-title`, not
   * `ms_struc2-ty_s_struc-title`), so an include is recorded as a placeholder
   * here and replaced by the fields it names once every structure is known -
   * an include may name a structure declared further down. */
  for (const m of structureBlocks(content, '.')) {
    const fields = [];
    for (const line of m[2].split('\n')) {
      const inc = /^\s*INCLUDE\s+(?:TYPE|STRUCTURE)\s+(\w+)\s*\./i.exec(line);
      if (inc) { fields.push({ include: inc[1].toLowerCase() }); continue; }
      for (const f of fieldMatches(line)) fields.push(fieldOf(f));
    }
    structs.set(m[1].toLowerCase(), fields);
  }
  /* A structure that includes one the class does not declare - a DDIC
   * table (`INCLUDE TYPE z2ui5_t_11.`), another class's type - has fields
   * this source cannot list. It is OPEN: the fields it does list are still
   * read, but it is never a complete shape, so no path into it is reported
   * as missing (rule 5, "unknown is not missing"). The include used to
   * contribute nothing, which made a row of `INCLUDE TYPE z2ui5_t_11` plus
   * two fields a row of exactly those two, and every bound DDIC field of it
   * an unknown-binding-path (abap2UI5-addons/layout-management). */
  const open = new Set();
  const resolveIncludes = (name, depth = 0) => {
    const fields = structs.get(name);
    if (!fields || depth > 15) return fields ?? [];
    if (!fields.some((f) => f.include)) return fields;
    const out = [];
    for (const f of fields) {
      if (!f.include) { out.push(f); continue; }
      if (f.include === name) continue; // a structure cannot include itself
      if (!structs.has(f.include)) { open.add(name); continue; }
      out.push(...resolveIncludes(f.include, depth + 1));
      if (open.has(f.include)) open.add(name);
    }
    structs.set(name, out);
    return out;
  };
  for (const name of [...structs.keys()]) resolveIncludes(name);

  /* ty_t_x -> row type name, from every TYPES declaration the class writes -
   * chained (`TYPES: BEGIN OF ty_row, …, END OF ty_row, ty_t_rows TYPE
   * STANDARD TABLE OF ty_row WITH EMPTY KEY.`) or not, STANDARD, SORTED or
   * HASHED, or with no table category at all (`TYPE TABLE OF`). The old
   * reader knew exactly one spelling, `TYPES name TYPE STANDARD TABLE OF`,
   * so a table type declared in a chain - the commonest form in the corpora,
   * 64 of them - was no table to the model: the DATA typed with it became a
   * scalar '', there was no template row, and every rule that resolves
   * against a row went silent. A type ALIAS (`TYPES ty_a TYPE ty_b`) follows
   * its target so a DATA typed with the alias resolves the same way. */
  const tables = new Map();
  /* ty_title -> string: a type that names a built-in (`TYPES ty_title TYPE
   * string.`, `TYPES ty_id TYPE c LENGTH 10.`). Read so that another class
   * borrowing it (`DATA mv_title TYPE zcl_x=>ty_title`) knows it is a
   * scalar; the class's own are told apart by the `ty_` prefix as before. */
  const scalars = new Map();
  const aliases = [];
  for (const el of declarationElements(content, /^TYPES$/i)) {
    const m = el.match(TABLE_DECL);
    if (m) { tables.set(m[1].toLowerCase(), m[2].toLowerCase()); continue; }
    const sc = el.match(/^(\w+)\s+TYPE\s+(\w+)(?:\s+LENGTH\s+\w+)?(?:\s+DECIMALS\s+\w+)?\s*$/i);
    if (sc && SCALAR_TYPE.test(sc[2])) { scalars.set(sc[1].toLowerCase(), sc[2].toLowerCase()); continue; }
    const a = el.match(/^(\w+)\s+TYPE\s+((?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+)\s*$/i);
    if (a) aliases.push([a[1].toLowerCase(), a[2].toLowerCase()]);
  }
  /* The types this class names in ANOTHER class or interface of the run
   * (`s_db TYPE z2ui5_cl_sql_history_api=>ty_s_entry`), copied in under the
   * name the class writes - before the aliases, so `TYPES ty_a TYPE
   * zcl_x=>ty_s.` follows them too. A type whose owner is not among the
   * sources stays unresolved and its shape unknown (see unknownFieldsOf). */
  if (classIndex) importForeignTypes(content, { structs, tables, open, scalars }, classIndex);
  for (let round = 0; round < 3; round++) {
    for (const [alias, target] of aliases) {
      if (scalars.has(target) && !scalars.has(alias)) scalars.set(alias, scalars.get(target));
      else if (tables.has(target) && !tables.has(alias)) tables.set(alias, tables.get(target));
      else if (structs.has(target) && !structs.has(alias)) {
        structs.set(alias, structs.get(target));
        if (open.has(target)) open.add(alias);
      }
    }
  }
  /* A table declared INSIDE a structure, with no table type of its own:
   *
   *   BEGIN OF ty_s_row,
   *     t_item TYPE STANDARD TABLE OF ty_s_item WITH EMPTY KEY,
   *   END OF ty_s_row.
   *
   * The field's type is then the whole phrase, which names no TYPES entry -
   * so the field read as a scalar, the nested aggregation bound to it had no
   * row, and every relative path in the INNER template went unjudged
   * (samples app 504, samples-controls 302 and 543). The phrase is registered
   * as a table type under its own spelling, which is what the two readers of
   * a field's type (defaultFor, parseRows) look up. */
  for (const fields of structs.values()) {
    for (const f of fields) {
      const m = f.type && !tables.has(f.type) && INLINE_TABLE.exec(f.type);
      if (m) tables.set(f.type, m[1].toLowerCase());
    }
  }
  return { structs, tables, open, scalars };
}

/* The TYPES a class or interface declares, for the other classes of a run to
 * resolve `owner=>type` against: `{ name, structs, tables, open, scalars }` as
 * parseTypes( ) reads them, from the DEFINITION part only (a TYPES inside a
 * method is local to it), or null when the source declares no type or is
 * neither a class nor an interface. Read into the class index
 * (classIndexOf in guide-rules.mjs). */
export function declaredTypesOf(source, { untyped = false } = {}) {
  const content = scrub(String(source));
  const cls = /\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)/i.exec(content);
  const intf = cls ? null : /^\s*INTERFACE\s+([\w/]+)(?=[\s.])(?!\s+(?:DEFERRED|LOAD)\b)/im.exec(content);
  const head = cls ?? intf;
  if (!head) return null;
  const close = new RegExp(cls ? '\\bENDCLASS\\b' : '\\bENDINTERFACE\\b', 'i').exec(content.slice(head.index));
  const definition = content.slice(head.index, close ? head.index + close.index : content.length);
  /* `untyped`: read a definition that declares no TYPES as well - its inline
   * `DATA: BEGIN OF x, …` structures are in `structs` under the attribute's
   * name (data-reference-below-app-attribute) */
  if (!untyped && !/\bTYPES\b/i.test(definition)) return null;
  const { structs, tables, open, scalars } = parseTypes(definition);
  if (!structs.size && !tables.size && !scalars.size) return null;
  return { name: head[1].toLowerCase(), kind: cls ? 'class' : 'interface', structs, tables, open, scalars };
}

/* Copy every `owner=>type` the class writes into `into` (parseTypes' own
 * maps), keyed by that spelling, when `owner` is in the class index with the
 * type among its declared ones - and, with it, the types it is built from:
 * the owner's own names are qualified with the owner (`ty_s_item` in
 * zcl_x is `zcl_x=>ty_s_item` here), so they can never be read as a type of
 * the class that borrows them. A name the owner does not declare either -
 * a DDIC type - is qualified all the same, which leaves it unknown here as
 * it is there. */
function importForeignTypes(content, into, classIndex) {
  const qualify = (owner, ft, t) => {
    if (!t || t.includes('=>') || t.includes('~') || SCALAR_TYPE.test(t) || SCALAR_TABLE_TYPE.test(t)) return t;
    if (/^\w+$/.test(t)) return `${owner}=>${t}`;
    // an inline table phrase: its row type is the owner's
    const m = INLINE_TABLE.exec(t);
    return m && !m[1].includes('=>') && !SCALAR_TYPE.test(m[1])
      ? t.slice(0, m.index + m[0].length - m[1].length) + `${owner}=>${m[1]}` + t.slice(m.index + m[0].length)
      : t;
  };
  const visit = (owner, name, depth) => {
    const key = `${owner}=>${name}`;
    if (depth > 15 || into.structs.has(key) || into.tables.has(key) || into.scalars?.has(key)) return;
    const ft = classIndex.get(owner)?.types;
    if (!ft) return;
    const follow = (t) => {
      const q = /^(?:(?:standard|sorted|hashed)\s+)?table\s+of\s+([\w/]+)=>(\w+)/i.exec(t) ?? /^([\w/]+)=>(\w+)$/.exec(t);
      if (q) visit(q[1].toLowerCase(), q[2].toLowerCase(), depth + 1);
    };
    if (ft.structs.has(name)) {
      const fields = ft.structs.get(name).map((f) => ({ ...f, type: qualify(owner, ft, f.type) }));
      into.structs.set(key, fields);
      if (ft.open.has(name)) into.open.add(key);
      for (const f of fields) {
        follow(f.type);
        const inline = INLINE_TABLE.exec(f.type);
        if (inline && !into.tables.has(f.type)) into.tables.set(f.type, inline[1].toLowerCase());
      }
    } else if (ft.tables.has(name)) {
      const row = qualify(owner, ft, ft.tables.get(name));
      into.tables.set(key, row);
      follow(row);
    } else if (ft.scalars?.has(name) && into.scalars) {
      // a built-in under the owner's name: a scalar here too
      into.scalars.set(key, ft.scalars.get(name));
    }
  };
  for (const m of blankLiterals(content).matchAll(/(?<![\w/])([\w/]+)\s*=>\s*(\w+)/g)) {
    const owner = m[1].toLowerCase();
    if (classIndex.get(owner)?.types) visit(owner, m[2].toLowerCase(), 0);
  }
}

/* A field's type that is itself a table: `[standard|sorted|hashed] table of
 * row …`, group 1 the row type. */
const INLINE_TABLE = /^(?:(?:standard|sorted|hashed)\s+)?table\s+of\s+((?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+)\b/i;

/* `name TYPE [STANDARD|SORTED|HASHED] TABLE OF row …` - group 1 the name,
 * group 2 the row type (possibly qualified). The table category is optional:
 * `TYPE TABLE OF` is a standard table. */
const TABLE_DECL = /^(\w+)\s+TYPE\s+(?:(?:STANDARD|SORTED|HASHED)\s+)?TABLE\s+OF\s+((?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+)\b/i;

/*
 * The declarations one keyword introduces, one element per declared name.
 *
 * ABAP declares in two shapes and both are everywhere: one statement per name
 * (`DATA mv_x TYPE string.`) and the chained form (`DATA: mv_x TYPE string,
 * mt_y TYPE ty_t_y READ-ONLY.`), where the keyword is written once and the
 * names are separated by commas at the top level. The readers here used to
 * see the first shape only, anchored on `^\s*DATA\s+name … \.` per line, so
 * every name in a chain was simply not declared as far as the model knew -
 * and `DATA: BEGIN OF …` blocks inside a chain hid the names after them too.
 *
 * Statements come from the same splitter every rule uses (dots inside
 * literals and parentheses are not boundaries), the chain is split on the
 * commas at parenthesis depth 0, and `BEGIN OF`/`END OF` nesting is tracked
 * so the fields of an inline structure are not mistaken for top-level names:
 * a `BEGIN OF x` element at the top level is reported as `BEGIN OF x` so a
 * caller can register the structure variable, its fields are not reported.
 * `keyword` selects DATA, CLASS-DATA or TYPES; the elements come back
 * trimmed, without the keyword and without the terminating dot.
 */
export function declarationElements(content, keyword) {
  /* The statements and their chained elements are the shared reading of the
   * source (lib/abap-model.mjs): where a statement ends, what a chain's
   * elements are and that a comma inside parentheses separates nothing are
   * decided there, once, for every reader. What is left here is the one
   * thing a declaration adds - a structure (`BEGIN OF x, … END OF x`) is ONE
   * element, its components are not, and it may stay open across
   * period-terminated statements. Each element is handed back as the text
   * it is written with (pragmas included; the callers blank them). */
  const out = [];
  let depth = 0;
  for (const stmt of abapModel(content).statements) {
    if (!stmt.keyword || !keyword.test(stmt.keyword)) continue;
    // `DATA(x) = …` is an inline declaration inside an expression, not a chain
    const next = stmt.tokens[1];
    if (!stmt.chained && next?.kind === 'op' && next.text === '(') continue;
    for (const toks of elementsOf(stmt)) {
      if (!toks.length) continue;
      const el = content.slice(toks[0].start, toks[toks.length - 1].end).trim();
      if (!el) continue;
      if (/^BEGIN\s+OF\b/i.test(el)) { if (depth === 0) out.push(el); depth++; continue; }
      if (/^END\s+OF\b/i.test(el)) { depth = Math.max(0, depth - 1); continue; }
      if (depth === 0) out.push(el);
    }
  }
  return out;
}

/* Every value the ABAP itself writes into a root attribute, keyed by the
 * attribute's model name.
 *
 * `model` cannot answer this. It carries the SEEDED value of a BOUND
 * variable and its seed regex reads exactly one shape (`x = `lit`.`), so a
 * field assigned a string template, a method result, or nothing at all all
 * arrive there as the same empty string. A rule that has to know whether the
 * BACKEND is an author of the string - and of what kind of string - needs the
 * assignments themselves.
 *
 * Two facts per name, and only two, because only two are safe to read off a
 * statement without following the data flow:
 *   any          - the class assigns the field somewhere at all
 *   allPlainText - every one of those assignments is a NON-EMPTY literal with
 *                  no digit in it (`n/a`, `unknown`). A literal like that
 *                  cannot be a date, a time or a number in any locale, so the
 *                  field is plain display text. An EMPTY literal certifies
 *                  nothing - `` is the neutral "not set yet" every input
 *                  field starts from - and neither does a template, a method
 *                  call or another variable, whose content is a runtime
 *                  matter.
 * A right-hand side may span lines - the statement ends at its period. A
 * write this reader does not see leaves the field unrecorded, which every
 * consumer must read as "cannot say". */
export function parseRootWrites(content) {
  const writes = new Map();
  const note = (name, plain) => {
    const w = writes.get(up(name)) ?? { any: true, allPlainText: true };
    if (!plain) w.allPlainText = false;
    writes.set(up(name), w);
  };
  // a literal with no digit in it can be neither a date nor a time
  const plainText = (rhs) => {
    const m = rhs.match(/^`((?:[^`]|``)*)`$/);
    return Boolean(m) && m[1].length > 0 && !/\d/.test(m[1]);
  };
  /* `me->x = …` is the same write as `x = …`. A component (`s-field = …`),
   * an inline declaration (`DATA(x) = …`) and a named argument inside a
   * VALUE #( ) body all fail the anchor rather than being excluded by hand:
   * none of them is `NAME =` at the start of a statement. The statements
   * and their tokens are the shared model's (lib/abap-model.mjs): the name
   * is the first word, or the word after a `me->` written without blanks,
   * and the `=` the next token - a `?=` or `+=` is an operator of its own -,
   * and the value everything after it up to the period. */
  for (const st of abapModel(content).statements) {
    const t = st.tokens;
    const me = t[0]?.kind === 'word' && t[0].upper === 'ME' && t[1]?.text === '->' && t[1].start === t[0].end && t[2]?.start === t[1].end ? 2 : 0;
    const name = t[me];
    const eq = t[me + 1];
    if (name?.kind !== 'word' || !/^\w+$/.test(name.text) || eq?.kind !== 'op' || eq.text !== '=' || t.length < me + 3) continue;
    if (/^(?:data|field-symbols|types|constants|methods|class|value)$/i.test(name.text)) continue;
    note(name.text, plainText(content.slice(eq.end, t[t.length - 1].end).trim()));
  }
  // a DATA … VALUE `lit` declaration authors the field just as an assignment does
  for (const [name, decl] of parseData(content)) {
    if (decl.value != null) note(name, plainText(String(decl.value).trim()));
  }
  return writes;
}

/* var -> { kind: 'scalar'|'table', type, value? }, every name a DATA or
 * CLASS-DATA statement of the class declares, however it is spelled: one per
 * statement or chained, STANDARD/SORTED/HASHED or plain `TABLE OF`, with a
 * LENGTH, DECIMALS, key clause, VALUE and READ-ONLY in any of the places ABAP
 * allows them. Names and types are folded to lower case.
 *
 * The type may be QUALIFIED - `z2ui5_cl_smp_app_489=>ty_s_result`,
 * `if_x~ty_z`. A variable typed by something the class does not declare takes
 * the "declared elsewhere, shape unknowable" branch in buildModel and its
 * paths are accepted rather than guessed at - which is only possible when the
 * declaration was SEEN. Every spelling this reader misses is a bound variable
 * "with no DATA declaration", mocked as a string, and a table mocked as a
 * string takes a whole family of row rules down without a word: this is the
 * blind spot that once hid `WITH DEFAULT KEY`, then the chained `TYPES:`
 * table type, then `READ-ONLY`. */
const DATA_DECL = new RegExp(String.raw`^(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?TABLE\s+OF\s+((?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+)|(REF\s+TO\s+[\w=>~/]+)|((?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+))(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?(?:\s+WITH\b[\s\S]*?)?(?:\s+VALUE\s+(${LITERAL}|abap_true|abap_false|-?\d+(?:\.\d+)?|IS\s+INITIAL))?(?:\s+READ-ONLY)?\s*$`, 'i');
const LIKE_DECL = /^(\w+)\s+LIKE\s+(\w+)(?:\s+READ-ONLY)?\s*$/i;
/* The other ways a declaration BORROWS its type - each was a bound variable
 * "with no DATA declaration", mocked as a string, and every field bound
 * below it an unknown-binding-path on code that is right:
 *   DATA ms_row  LIKE LINE OF mt_rows.       DATA ms_row TYPE LINE OF ty_t_rows.
 *   DATA mv_name LIKE ms_screen-title.       DATA mt_sel LIKE STANDARD TABLE OF ms_row WITH EMPTY KEY.
 * parseData( ) registers them with what they borrow from; whose type that is
 * takes the TYPES as well, so resolveBorrowed( ) settles it in deriveModel( ).
 * Until then - and for good, where the source does not show the lender - the
 * type is a name no class declares: "declared elsewhere, shape unknowable",
 * every path below it accepted (rule 5). */
const TYPE_NAME = String.raw`(?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+`;
const RANGE_DECL = new RegExp(String.raw`^(\w+)\s+(?:TYPE|LIKE)\s+RANGE\s+OF\s+(${TYPE_NAME}(?:-\w+)*)(?:\s+READ-ONLY)?\s*$`, 'i');
const LINE_OF_DECL = new RegExp(String.raw`^(\w+)\s+(TYPE|LIKE)\s+LINE\s+OF\s+(${TYPE_NAME})(?:\s+READ-ONLY)?\s*$`, 'i');
const LIKE_COMPONENT_DECL = /^(\w+)\s+LIKE\s+(\w+)((?:-\w+)+)(?:\s+READ-ONLY)?\s*$/i;
const LIKE_TABLE_DECL = /^(\w+)\s+LIKE\s+(?:(?:STANDARD|SORTED|HASHED)\s+)?TABLE\s+OF\s+(\w+)((?:-\w+)*)(?:\s+WITH\b[\s\S]*|\s+READ-ONLY)?\s*$/i;
const borrowedDecl = (text) => {
  let m;
  if ((m = text.match(LINE_OF_DECL))) return [m[1], { how: m[2].toUpperCase() === 'TYPE' ? 'line-of-type' : 'line-of-data', of: m[3].toLowerCase() }];
  if ((m = text.match(LIKE_COMPONENT_DECL))) return [m[1], { how: 'component', of: m[2].toLowerCase(), path: m[3].slice(1).toLowerCase().split('-') }];
  if ((m = text.match(LIKE_TABLE_DECL))) return [m[1], { how: 'table-of-data', of: m[2].toLowerCase(), path: m[3] ? m[3].slice(1).toLowerCase().split('-') : [] }];
  return null;
};

/** Settles the declarations that borrow their type (see above), in place:
 *  `types` is parseTypes( )'s, `vars` parseData( )'s with the named table
 *  types already read as tables. A lender this source does not show leaves
 *  the declaration as it is - of a type nobody here declares. */
function resolveBorrowed(vars, types) {
  const rowTypeOf = (decl) => (decl.type.startsWith('ty_') && types.structs.has(decl.type)
    ? decl.type : (types.tables.get(decl.type) ?? null));
  const known = (type) => types.structs.has(type) || types.tables.has(type) || types.scalars?.has(type) || SCALAR_TYPE.test(type);
  const as = (type) => ({ kind: types.tables.has(type) || SCALAR_TABLE_TYPE.test(type) ? 'table' : 'scalar', type });
  for (const [name, decl] of vars) {
    const b = decl.borrowed;
    if (!b) continue;
    const lender = b.how === 'line-of-type' ? null : vars.get(b.of);
    // the type of `a-b-c`: down the components of a's structure
    const below = (path) => {
      let t = lender.kind === 'table' ? null : lender.type;
      for (const step of path) {
        if (t === null) break;
        t = types.structs.get(t)?.find((f) => f.name.toLowerCase() === step)?.type ?? null;
      }
      return t;
    };
    let type = null;
    const table = b.how === 'table-of-data';
    if (b.how === 'line-of-type') type = types.tables.get(b.of) ?? null;
    else if (!lender || lender.borrowed) type = null; // not shown, or itself not settled: one level, like `LIKE a`
    else if (b.how === 'line-of-data') type = lender.kind === 'table' ? rowTypeOf(lender) ?? (known(lender.type) && !types.tables.has(lender.type) ? lender.type : null) : null;
    else type = below(b.path);
    if (type === null || !known(type)) continue;
    vars.set(name, table ? { kind: 'table', type } : as(type));
  }
}

export function parseData(content) {
  const vars = new Map();
  const likes = [];
  for (const el of declarationElements(content, /^(?:CLASS-)?DATA$/i)) {
    /* An INLINE structure - `DATA: BEGIN OF message, … END OF message.` -
     * names no type at all: the variable and its structure are declared in
     * one go. parseTypes collects it under its own name, so the variable is
     * registered with itself as the type and every consumer that asks
     * `types.structs.has(decl.type)` resolves it like a named ty_s_. */
    const begin = el.match(/^BEGIN\s+OF\s+(\w+)/i);
    if (begin) {
      const name = begin[1].toLowerCase();
      if (!vars.has(name)) vars.set(name, { kind: 'scalar', type: name });
      continue;
    }
    // a `##NO_TEXT` / `##NEEDED` after the VALUE is no part of the
    // declaration - read as one, the whole variable was undeclared
    const m = blankPragmas(el).trim().match(DATA_DECL);
    if (m) {
      const name = m[1].toLowerCase();
      if (m[2]) vars.set(name, { kind: 'table', type: m[2].toLowerCase() });
      else if (m[4]) {
        const value = m[5] && !/^IS\s+INITIAL$/i.test(m[5]) ? m[5] : undefined;
        vars.set(name, { kind: 'scalar', type: m[4].toLowerCase(), value });
      }
      // a reference (m[3]) is not model data: it stays undeclared on purpose,
      // as it always was - binding-to-reference judges those
      continue;
    }
    const like = blankPragmas(el).trim().match(LIKE_DECL);
    if (like) { likes.push([like[1].toLowerCase(), like[2].toLowerCase()]); continue; }
    /* `DATA mt_range TYPE RANGE OF i.` - a table (of SIGN, OPTION, LOW, HIGH)
     * whose row type has no name: declared, a table, its rows not judged */
    const range = blankPragmas(el).trim().match(RANGE_DECL);
    if (range) { if (!vars.has(range[1].toLowerCase())) vars.set(range[1].toLowerCase(), { kind: 'table', type: `range of ${range[2].toLowerCase()}` }); continue; }
    const borrowed = borrowedDecl(blankPragmas(el).trim());
    if (borrowed && !vars.has(borrowed[0].toLowerCase())) {
      const [name, from] = borrowed;
      vars.set(name.toLowerCase(), { kind: 'scalar', type: `${from.how} ${from.of}`, borrowed: from });
    }
  }
  // `DATA b LIKE a` takes a's declaration, one level deep
  for (const [name, other] of likes) {
    if (!vars.has(name) && vars.has(other)) vars.set(name, { ...vars.get(other), value: undefined });
  }
  return vars;
}

/* the generic types SCALAR_TYPE lists for a parameter: no DATA is declared
 * with them, and `data`/`any` say nothing about what arrives */
const GENERIC_TYPE = /^(clike|csequence|numeric|simple|any|data)$/i;
const scalarDefault = (type) =>
  BOOLEAN.test(type) ? false : NUMERIC.test(type) ? 0 : '';
/* the types abap2UI5's JSON writes as a boolean (z2ui5_cl_ui5_ajs: abap_bool,
 * abap_boolean, xsdboolean, flag, xfeld) - boole_d is not among them */
const BOOLEAN = /^(abap_bool|abap_boolean|xsdboolean|flag|xfeld)$/i;

/* A row whose shape comes from a declared structure, not from whatever a
 * VALUE #( ) seed happened to set. Non-enumerable, so it never reaches the
 * JSON model the renderer is handed. */
const markComplete = (row) => Object.defineProperty(row, '__complete', { value: true });
/* A bound variable typed by something the class does not declare - a DDIC
 * structure or CDS entity, a type owned by another class. Its shape is simply
 * not knowable from this source, so the SHAPE gets this marker and every path
 * below it is accepted rather than guessed at. (Most real apps bind DDIC
 * structures; reporting their fields as missing would be noise, not a check.) */
const markUnknown = (o) => Object.defineProperty(o, '__unknownShape', { value: true });
/* ...and one whose TYPE is not known either - not a structure with an
 * include this source cannot resolve (that is still a structure), but a name
 * that may as well be a number or a table: `DATA mv_x TYPE zde_x`. The shape
 * is an object only so that paths below it are accepted; a rule that asks
 * whether the value IS a collection (collection-bound-to-property) does not
 * judge it. */
const markUnknownType = (o) => Object.defineProperty(markUnknown(o), '__unknownType', { value: true });
/* The fields of a known structure whose OWN type is not knowable here - a
 * DDIC type, a type of a class that is not among the sources
 * (`s_db TYPE zcl_other=>ty_s_entry`). The field exists and keeps the ''
 * of a scalar (a structure-or-scalar guess as `{}` would be a
 * collection-bound-to-property on every text it feeds), but a path BELOW
 * it is not judged: `{S_DB/TABNAME}` was "the rows have no such field" on
 * a component the other class declares (abap2UI5-addons/sql-console).
 * Non-enumerable, like the other two markers. */
const markUnknownFields = (obj, fields, types) => {
  const unknown = fields.filter((f) => !knownType(f.type, types)).map((f) => up(f.name));
  return unknown.length ? Object.defineProperty(obj, '__unknownFields', { value: new Set(unknown) }) : obj;
};
const knownType = (type, types) => !type || types.structs.has(type) || types.tables.has(type) || types.scalars?.has(type)
  || SCALAR_TYPE.test(type) || SCALAR_TABLE_TYPE.test(type)
  // `c LENGTH 10` and friends: a built-in with its length
  || /^(?:c|n|x|p)\b/i.test(type);
/* the ABAP built-ins a scalar declaration can name; anything else that is not
 * a declared struct/table is a type we cannot see into */
/* Standard ABAP table types of a SCALAR row. They are tables, but neither
 * declared in the class (so `types.tables` cannot know them) nor written in
 * the inline `STANDARD TABLE OF` form parseData recognizes - and a scalar ''
 * where the view binds an array property fails strict validation
 * (`"" is of type string, expected sap.ui.core.Priority[]`). */
const SCALAR_TABLE_TYPE = /^(string_table|stringtab|char_tab|int4_table)$/i;

/* DDIC types every system has and that are a built-in underneath - the
 * predefined integer, date, time and string types, the flag and text data
 * elements, timestamps, GUIDs. They are no declaration the source shows, but
 * what they are is not a matter of the system: `DATA mv_cols TYPE int4` is a
 * number. Read as an unknown type it was an object of unknown shape, and a
 * collection-bound-to-property on every property it was bound to
 * (abap2UI5-addons/layout-management, eight ComboBox selectedKeys). Every
 * other DDIC name stays unknown, and an unknown shape is not judged. */
const DDIC_SCALAR = String.raw`int4|dats|tims|datum|uzeit|sydatum|syuzeit|sstring|rawstring|flag|xfeld|boole_d|xsdboolean|text\d+|timestamp|timestampl|tzntstmps|tzntstmpl|sysuuid_(?:c22|c32|c36|x16)|spras|sylangu`;
const SCALAR_TYPE = new RegExp(String.raw`^(string|xstring|i|int1|int2|int8|f|p|d|t|c|n|x|decfloat16|decfloat34|utclong|abap_bool|abap_boolean|char\d*|numc\d*|clike|csequence|numeric|simple|any|data|${DDIC_SCALAR})$`, 'i');

/* The initial value of a field, following the class's own TYPES: a nested
 * structure is an object with its fields, a nested table one row of them -
 * not the empty string a scalar would get. That is what makes a deep path
 * like {TRANSACTION_AMOUNT/SIZE} resolvable, and what makes a nested
 * aggregation binding hand its template a row instead of a string. */
function defaultFor(type, types, depth = 0) {
  /* A cycle has to end somewhere. ABAP cannot express one - a structure
   * containing itself does not activate - so this only ever catches a type
   * graph misread out of garbage input, and the number just has to clear real
   * nesting: sample 138 in abap2UI5/samples nests seven deep on purpose, and
   * at the old limit of 5 its deepest field silently stopped existing. */
  if (depth > 15) return '';
  if (types.structs.has(type)) {
    const fields = types.structs.get(type);
    const obj = markUnknownFields(Object.fromEntries(
      fields.map((f) => [up(f.name), defaultFor(f.type, types, depth + 1)])
    ), fields, types);
    // the fields declared as a single value (see `scalars` in buildModel)
    Object.defineProperty(obj, '__scalars', {
      value: new Set(fields.filter((f) => f.type && ((SCALAR_TYPE.test(f.type) && !GENERIC_TYPE.test(f.type)) || types.scalars?.has(f.type))).map((f) => up(f.name))),
    });
    return types.open?.has(type) ? markUnknown(obj) : markComplete(obj);
  }
  const rowType = types.tables.get(type);
  if (rowType) {
    return types.structs.has(rowType) ? [defaultFor(rowType, types, depth + 1)] : [];
  }
  return scalarDefault(type);
}

const coerceScalar = (raw, type) =>
  ABAP_TRUE.test(raw) ? true
    : ABAP_FALSE.test(raw) ? false
      : isLiteral(raw) ? (NUMERIC.test(type) ? Number(literalText(raw)) || 0 : literalText(raw))
        : isTemplate(raw) ? (NUMERIC.test(type) ? Number(templateText(raw)) || 0 : templateText(raw) ?? '')
          : NUMERIC.test(type) ? Number(raw) : raw;

/* Parse one VALUE #( ... ) region into JS rows, typed by the row's fields.
 * `shape` decides what an unseeded field becomes: with it, the field is
 * present with its initial value and the row is marked as a known shape;
 * without it, the row carries only what the seed actually set. The two are
 * needed for different jobs - see buildModel. */
function parseRows(region, rowType, types, shape = false) {
  const fields = types.structs.get(rowType) || [];
  const fType = (n) => fields.find((f) => f.name.toLowerCase() === n.toLowerCase())?.type || 'string';
  const rows = [];
  let depth = 0;
  let str = null;
  let start = -1;
  for (let i = 0; i < region.length; i++) {
    const c = region[i];
    if (str) {
      // a template's `\{`, `\|` and `\\` are the character, never a boundary
      if (str === '|' && c === '\\') { i++; continue; }
      if (c === str) str = null;
      continue;
    }
    if (c === '`' || c === "'" || c === '|') { str = c; continue; }
    if (c === '(') { if (depth === 0) start = i + 1; depth++; }
    else if (c === ')') {
      depth--;
      if (depth === 0 && start >= 0) {
        rows.push(region.slice(start, i));
        start = -1;
      }
    }
  }
  /* An ABAP structure always has ALL its fields - a VALUE #( ) seed that
   * sets two of five does not make the other three absent, it leaves them
   * at their initial value. Starting from the field defaults keeps the mock
   * faithful (a binding to an unseeded field renders empty instead of
   * breaking) and marks the row as a KNOWN shape, which is what lets the
   * property gate judge a relative binding path at all. */
  const complete = shape && fields.length > 0 && !types.open?.has(rowType);
  return rows.map((rowSrc) => {
    const row = complete
      ? markUnknownFields(Object.fromEntries(fields.map((f) => [up(f.name), defaultFor(f.type, types)])), fields, types)
      : {};
    if (complete) markComplete(row);
    else if (shape && types.open?.has(rowType)) markUnknown(row);
    /* A value that is a PARENTHESISED expression - `COND #( … )`, `SWITCH
     * #( … )`, `CONV string( … )`, a method call, a bare `( … )` - is one
     * value, skipped as a region (SEED_CALL): read pair by pair, the `mv_ok
     * = abap_true` inside a COND's WHEN leaked out as a FIELD of the row,
     * and the field itself was seeded "" - a false render error on an enum
     * (`"" is not a ValueState`). */
    const pairRe = new RegExp(String.raw`(\w+)\s*=\s*(${SEED_LITERAL}|VALUE\s+(?:#|\w+)\s*\(|abap_true|abap_false|-?\d+(?:\.\d+)?|${SEED_CALL}|\w+)`, 'gi');
    let p;
    while ((p = pairRe.exec(rowSrc)) !== null) {
      const [, name, raw] = p;
      const t = fType(name);
      if (raw.endsWith('(') && !/^VALUE\b/i.test(raw)) {
        const open = p.index + p[0].length - 1;
        const { end } = parenRegion(rowSrc, open);
        pairRe.lastIndex = end + 1;
        /* a conditional whose every branch is a literal has a closed set of
         * values, and the one it takes when no WHEN holds - the ELSE - is the
         * row's value for the model. Anything else is computed at runtime:
         * the render model leaves the field out (the control keeps its
         * default, as for an unseeded scalar), the shape keeps the declared
         * default so the path is still judged. */
        const values = literalBranches(rowSrc.slice(open - raw.length + 1, end + 1), seedResolver, [], 0, null);
        if (values) {
          const v = values[values.length - 1];
          row[up(name)] = NUMERIC.test(t) ? (typeof v === 'number' ? v : Number(v) || 0) : v;
        } else if (shape) {
          row[up(name)] = defaultFor(t, types);
        }
        continue;
      }
      if (/^VALUE\b/i.test(raw)) {
        const open = rowSrc.indexOf('(', p.index + p[0].length - 1);
        const sub = parenRegion(rowSrc, open);
        if (types.structs.has(t)) {
          // a nested STRUCTURE, not a table: VALUE #( a = 1 b = 2 ) is one
          // row, not a list of them - wrapping it in the parens a row would
          // have makes it parse as exactly that
          row[up(name)] = parseRows(`(${sub.body})`, t, types, shape)[0]
            ?? (shape ? defaultFor(t, types) : {});
        } else {
          const subRow = types.tables.get(t) || t;
          row[up(name)] = parseRows(sub.body, subRow, types, shape);
        }
        pairRe.lastIndex = sub.end + 1;
      } else if (isLiteral(raw)) {
        const text = literalText(raw);
        row[up(name)] = NUMERIC.test(t) ? Number(text) || 0 : text;
      } else if (isTemplate(raw)) {
        // a template without an interpolation is its text; with one, the
        // value is composed at runtime and the field keeps its default
        const text = templateText(raw);
        row[up(name)] = text === null
          ? (shape ? defaultFor(t, types) : scalarDefault(t))
          : NUMERIC.test(t) ? Number(text) || 0 : text;
      } else if (ABAP_TRUE.test(raw)) row[up(name)] = true;
      else if (ABAP_FALSE.test(raw)) row[up(name)] = false;
      else if (/^-?\d/.test(raw)) row[up(name)] = NUMERIC.test(t) ? Number(raw) : raw;
      // bare identifiers (derived values) keep the field default:
      else row[up(name)] = shape ? defaultFor(t, types) : scalarDefault(t);
    }
    return row;
  });
}

/* The literal scalar seeds of a source text: `name = <literal>.`, keyed by
 * the lower-cased name, the last one winning. The statements are the
 * model's (statementSpans( )), so a line that only closes another
 * statement - the last parameter of a CALL, the last condition of a WHERE -
 * is none, and a seed that shares its line with another statement
 * (`WHEN \`A\`. mv_x = \`a\`.`) is one: the line reader this replaced read
 * a seed only where it stood alone on its line. */
function scalarSeeds(text) {
  const seeds = new Map();
  for (const st of statementSpans(blankPragmas(text))) {
    const seed = seedOf(st);
    if (seed && !seed.runtime) seeds.set(seed.name, seed.value);
  }
  return seeds;
}

/* The seed a statement of statementSpans( ) is, or null: `name = <value>`
 * or `me->name = <value>` (assignmentHead( ) reads the target; an inline
 * DATA( ) is a local and no seed), the value one literal or template,
 * abap_true / abap_false or a number. `name` is folded to lower case;
 * `runtime` is set for a template with an interpolation - a write, but of
 * a value only the running class knows. */
const SEED_VALUE = new RegExp(String.raw`^(?:${SEED_LITERAL}|abap_true|abap_false|-?\d+(?:\.\d+)?)$`, 'i');
function seedOf(st) {
  const head = assignmentHead(st.tokens);
  if (!head || head.inline || head.concat) return null;
  const value = st.text.slice(head.eq.end - st.offset).trim();
  if (!SEED_VALUE.test(value)) return null;
  return { name: head.name.toLowerCase(), value, runtime: isTemplate(value) && templateText(value) === null };
}

/* The keyword a statement of statementSpans( ) starts with: its first token
 * in upper case when that is a word, '' otherwise. The whole word: `do-x =
 * 1.` (a component of a structure named `do`) starts with no keyword - the
 * `\b` of the regular expressions this replaced read it as a DO, and the
 * statements behind it as the loop's body. */
const leadKeyword = (st) => (st.tokens[0]?.kind === 'word' ? st.tokens[0].upper : '');
/* a SELECT that reads once, and so is no loop: SINGLE, or a whole table at
 * once - INTO or APPENDING, with or without CORRESPONDING FIELDS OF, then
 * TABLE - unless PACKAGE SIZE makes it a loop over packages again. Read
 * from its words, not from a literal (`WHERE kind = 'SINGLE'`). */
const hasWords = (st, words) => !findWords(st.tokens, words).next().done;
const SELECT_ONCE = (st) => !hasWords(st, ['PACKAGE', 'SIZE'])
  && (hasWords(st, ['SINGLE']) || ['INTO', 'APPENDING'].some((w) => hasWords(st, [w, 'TABLE']) || hasWords(st, [w, 'CORRESPONDING', 'FIELDS', 'OF', 'TABLE'])));
const LOOP_END = new Map([['LOOP', 'ENDLOOP'], ['WHILE', 'ENDWHILE'], ['DO', 'ENDDO'], ['SELECT', 'ENDSELECT']]);

/* The names a source span gives a literal on EVERY path through it: a seed
 * at the span's own level, or one that every arm of a complete IF … ELSE …
 * ENDIF (or CASE … WHEN OTHERS … ENDCASE) gives, recursively. A seed in a
 * LOOP, WHILE, DO, a SELECT loop or a CATCH arm may not run at all; a TRY
 * body counts as running. What `seeds` holds is the candidate set -
 * scalarSeeds( ) over the same text - so a name outside it is never asked
 * about. The statements and their keywords are the model's
 * (statementSpans( ), the first token). */
function unconditionalSeeds(text, seeds) {
  const stmts = statementSpans(blankPragmas(text)).filter((st) => st.tokens.length);
  let i = 0;
  const kw = (k) => leadKeyword(stmts[k]);
  const at = (k, words) => k < stmts.length && words.includes(kw(k));
  const only = (k, words) => stmts[k].tokens.length === words.length && words.every((w, j) => stmts[k].tokens[j].kind === 'word' && stmts[k].tokens[j].upper === w);
  // one block up to (not including) a statement starting with one of
  // `stop`; the set of names it seeds on every path
  const block = (stop) => {
    const out = new Set();
    while (i < stmts.length && !stop.includes(kw(i))) {
      const st = stmts[i];
      const k = kw(i);
      if (k === 'IF') {
        i++;
        const arms = [block(['ELSEIF', 'ELSE', 'ENDIF'])];
        let complete = false;
        while (at(i, ['ELSEIF', 'ELSE'])) {
          if (only(i, ['ELSE'])) complete = true;
          i++;
          arms.push(block(['ELSEIF', 'ELSE', 'ENDIF']));
        }
        i++; // ENDIF
        if (complete) for (const n of arms[0]) if (arms.every((a) => a.has(n))) out.add(n);
        continue;
      }
      if (k === 'CASE') {
        i++;
        const arms = [];
        let complete = false;
        while (at(i, ['WHEN'])) {
          if (only(i, ['WHEN', 'OTHERS'])) complete = true;
          i++;
          arms.push(block(['WHEN', 'ENDCASE']));
        }
        i++; // ENDCASE
        if (complete && arms.length) for (const n of arms[0]) if (arms.every((a) => a.has(n))) out.add(n);
        continue;
      }
      if (LOOP_END.has(k) && !(k === 'SELECT' && SELECT_ONCE(st))) {
        i++;
        block([LOOP_END.get(k)]);
        i++;
        continue;
      }
      if (k === 'TRY') {
        i++;
        for (const n of block(['CATCH', 'CLEANUP', 'ENDTRY'])) out.add(n);
        while (at(i, ['CATCH', 'CLEANUP'])) { i++; block(['CATCH', 'CLEANUP', 'ENDTRY']); }
        i++;
        continue;
      }
      const seed = seedOf(st);
      if (seed && seeds.has(seed.name)) out.add(seed.name);
      i++;
    }
    return out;
  };
  return block([]);
}

/* The scalars a source text WRITES with something other than a literal - an
 * expression, a method result, a SELECT, an IMPORTING/CHANGING actual. Their
 * value is a runtime matter: a start-path model that found no literal for
 * one of them must not conclude the attribute is still initial. Read per
 * statement of the model (statementSpans( )) and its tokens:
 *   - an assignment `name =` / `me->name =` / `name ?=` (assignmentHead( ),
 *     no inline DATA( )) whose value is no literal seed (seedOf( )), and
 *     every `name &&=`, `+=`, `-=`, `*=`, `/=`;
 *   - the target behind INTO (`INTO [TABLE] [@][DATA(]name`);
 *   - the actual of each `formal = name` in an IMPORTING, CHANGING,
 *     RECEIVING or TABLES section of a call;
 *   - the target behind the last TO of a MOVE, MOVE-CORRESPONDING or ASSIGN.
 * A name is the part of a word before its first `-` (a component writes its
 * structure), folded to lower case. */
function scalarWrites(text) {
  const out = new Set();
  const add = (t) => { const m = t?.kind === 'word' && /^\w+/.exec(t.text); if (m) out.add(m[0].toLowerCase()); };
  const word = (t, w) => t?.kind === 'word' && t.upper === w;
  const op = (t, o) => t?.kind === 'op' && t.text === o;
  // `me->name` as the one target token behind it: the index of `name`
  const target = (t, k) => (word(t[k], 'ME') && op(t[k + 1], '->') && t[k + 1].start === t[k].end && t[k + 2]?.start === t[k + 1].end ? k + 2 : k);
  for (const st of statementSpans(text)) {
    const t = st.tokens.filter((x) => x.kind !== 'pragma');
    if (!t.length) continue;
    const head = assignmentHead(st.tokens);
    if (head && !head.inline) {
      // `name &&= …` appends to whatever the name held: a runtime value
      const seed = head.concat ? null : seedOf(st);
      if (!seed || seed.runtime) out.add(head.name.toLowerCase());
    } else if (!head) {
      /* `name ?= …` and the arithmetic `name += …`, `-=`, `*=`, `/=` - the
       * last tokenized as a word `/` (a namespace starts with one) and `=` */
      const k = target(t, 0);
      const divides = t[k + 1]?.kind === 'word' && t[k + 1].text === '/' && op(t[k + 2], '=') && t[k + 2].start === t[k + 1].end;
      if (k < t.length && t[k].kind === 'word' && /^\w+$/.test(t[k].text)
        && (['?=', '+=', '-=', '*='].some((o) => op(t[k + 1], o)) || divides)) add(t[k]);
    }
    for (const at of findWords(t, ['INTO'])) {
      let k = at + 1;
      if (word(t[k], 'TABLE')) k++;
      if (op(t[k], '@')) k++;
      if (word(t[k], 'DATA') && op(t[k + 1], '(') && t[k + 1].start === t[k].end) k += 2;
      add(t[target(t, k)]);
    }
    /* the actuals of a call's IMPORTING, CHANGING, RECEIVING and TABLES
     * sections are written; those of EXPORTING and EXCEPTIONS are not, also
     * where they come after one of the others (`m( IMPORTING ev = a
     * EXPORTING iv = b )` writes a, not b) */
    let writing = false;
    for (let j = 0; j + 2 < t.length; j++) {
      if (['IMPORTING', 'CHANGING', 'RECEIVING', 'TABLES'].some((w) => word(t[j], w))) writing = true;
      else if (word(t[j], 'EXPORTING') || word(t[j], 'EXCEPTIONS')) writing = false;
      else if (writing && t[j].kind === 'word' && op(t[j + 1], '=')) add(t[target(t, j + 2)]);
    }
    const mover = t.findIndex((x) => word(x, 'MOVE') || word(x, 'MOVE-CORRESPONDING') || word(x, 'ASSIGN'));
    if (mover >= 0) {
      let to = -1;
      for (let k = mover + 1; k < t.length; k++) if (word(t[k], 'TO')) to = k;
      if (to >= 0) add(t[target(t, to + 1)]);
    }
  }
  return out;
}

/* The table seeds of a source text and its derived seeds, read per
 * statement of the model (statementSpans( )) with assignmentHead( ) - an
 * attribute, `me->` or not, never an inline DATA( ):
 *   - `name = VALUE #( … )` or `VALUE ty( … )`: keyed by the lower-cased
 *     name, the constructor's body (parenRegion( )) as the value, the last
 *     one winning. `mt_rows = VALUE #( ).` CLEARS the table - a filter that
 *     empties it before refilling it in a loop (samples app 053). Read as a
 *     seed it replaced the real one, the table came out empty, its row shape
 *     with it, and every relative field of the template went unchecked. An
 *     empty constructor seeds nothing; the declared TYPES still give the row.
 *   - `name = table[ n ]-field` (`me->` before the table or not): in source
 *     order, the field as written. */
function tableSeeds(content) {
  const tableSeed = new Map();
  const derivedSeed = [];
  const word = (t, w) => t?.kind === 'word' && t.upper === w;
  const op = (t, o) => t?.kind === 'op' && t.text === o;
  const name = (t) => t?.kind === 'word' && /^\w+$/.test(t.text);
  for (const st of statementSpans(content)) {
    const head = assignmentHead(st.tokens);
    if (!head || head.inline || head.concat) continue;
    const v = st.tokens.filter((t) => t.kind !== 'pragma' && t.start >= head.eq.end);
    if (word(v[0], 'VALUE') && (op(v[1], '#') || name(v[1])) && op(v[2], '(') && v.length > 3) {
      const body = parenRegion(content, v[2].start).body;
      if (body !== undefined && !body.trim()) continue;
      tableSeed.set(head.name.toLowerCase(), body);
      continue;
    }
    let k = 0;
    if (word(v[0], 'ME') && op(v[1], '->') && v[1].start === v[0].end && v[2]?.start === v[1].end) k = 2;
    const [tab, open, index, close, dash, field] = v.slice(k);
    if (v.length === k + 6 && name(tab) && op(open, '[') && open.start === tab.end && index?.kind === 'word' && /^\d+$/.test(index.text)
      && op(close, ']') && op(dash, '-') && dash.start === close.end && name(field) && field.start === dash.end) {
      derivedSeed.push({ target: head.name.toLowerCase(), table: tab.text.toLowerCase(), index: +index.text, field: field.text });
    }
  }
  return { tableSeed, derivedSeed };
}

/* `init`, when given, is the class's start path (initPath( ) in
 * abap-source.mjs) and turns this into the model of the FIRST display: a
 * scalar takes its literal seed from the start path, then its declared
 * VALUE, and only a scalar the start path writes some other way keeps the
 * class-wide guess. Everything else stays initial - which is what an
 * attribute that only an event handler fills really is when the view is
 * first shown, and what the class-wide model hid by borrowing the handler's
 * value (samples-stack app 013: a MessageStrip type seeded `Error` in a CATCH
 * block, rendered with it, and shipped as "" on every start). Tables are
 * left as they are: a row the class builds at runtime is judged by
 * enum-field-unset-on-insert, and an empty array has no binding to resolve. */
function buildModel(content, boundVars, types, vars, notes, shape = false, init = null) {
  const model = {};
  /* the bound variables DECLARED as a single value (`TYPE string`, `TYPE i`,
   * a `ty_` that names a built-in) - not the ones that merely come out as ''
   * because nothing better is known: an undeclared variable, an alias of a
   * type another class owns. Kept off the JSON (non-enumerable), for the one
   * question a '' cannot answer: is this certainly NOT a table? */
  const scalars = new Set();
  // every seed map and lookup is keyed by the lower-cased name: `MT_ROWS =
  // VALUE #( )` seeds the table declared as `mt_rows`
  const scalarSeed = scalarSeeds(content);
  const initText = init ? init.spans.map((s) => content.slice(s.from, s.to)).join('\n.\n') : null;
  const initSeed = init ? scalarSeeds(initText) : null;
  const initWrites = init ? scalarWrites(initText) : null;
  /* the seeds the start path gives on every path through it - one span at a
   * time, since each span runs whole (a method the path calls, main( )'s
   * prefix, the init arm) */
  const initSure = init ? new Set(init.spans.flatMap((sp) => [...unconditionalSeeds(content.slice(sp.from, sp.to), initSeed)])) : null;
  const { tableSeed, derivedSeed } = tableSeeds(content);
  for (const bound of boundVars) {
    const v = bound.toLowerCase();
    const declared = vars.get(v);
    if (!declared) { notes.push(`bound variable ${bound} has no DATA declaration — mocked as string`); model[up(v)] = ''; continue; }
    /* typed by a scalar TYPES of another class of the run (`DATA mv_title
     * TYPE zcl_x=>ty_title`, ty_title a string there): the built-in it
     * names. Read as an unknown type it was an empty object in the shape,
     * and a collection-bound-to-property on every text it was bound to. */
    const builtin = declared.kind !== 'table' && types.scalars?.get(declared.type);
    const decl = builtin ? { ...declared, type: builtin } : declared;
    if (decl.kind === 'table') {
      const rowType = decl.type.startsWith('ty_') && types.structs.has(decl.type)
        ? decl.type : (types.tables.get(decl.type) || decl.type);
      /* An UNSEEDED table (filled in code — `t_pages = t_company.`) gets a
       * declared row in the SHAPE, so binding paths can still be judged, and
       * an EMPTY array in the render model: the same reason a scalar is not
       * invented above. A made-up all-empty row is instantiated by the render
       * gate and then fails strict validation on the first enum or date
       * property (`"" is of type string, expected sap.m.AvatarShape`) —
       * reporting the harness's own row, not the port. */
      model[up(v)] = tableSeed.has(v)
        ? parseRows(tableSeed.get(v), rowType, types, shape)
        : types.structs.has(rowType) && shape
          ? [defaultFor(rowType, types)]
          // scalar-row table bound to an array property: an empty array — a {}
          // row would fail strict property validation
          : [];
    } else if (types.structs.has(decl.type)) {
      /* A bound STRUCTURE: the framework flattens ms_x-field to /MS_X/FIELD,
       * so the model needs the object. Its fields are only known from the
       * type - what a seed assigns to a single component is not followed - so
       * the render model gets an empty object (bindings resolve to the
       * control's default) and the shape gets the declared fields. */
      model[up(v)] = shape ? defaultFor(decl.type, types) : {};
    } else if (shape && !SCALAR_TYPE.test(decl.type) && !decl.type.startsWith('ty_')) {
      // type not declared in this class (DDIC entity, another class's type):
      // shape unknown - accept whatever path the view addresses below it
      model[up(v)] = markUnknownType({});
    } else {
      const t = decl.type;
      if (SCALAR_TYPE.test(t) && !GENERIC_TYPE.test(t)) scalars.add(up(v));
      /* A type this class does not declare and ABAP does not build in - a
       * DDIC type, or one owned by another class (`zcl_x=>ty_t_token`).
       * Whether it is a string, a structure or a table is not knowable from
       * this source, so without a seed the RENDER model leaves the variable
       * out and the control keeps its default. It used to get the '' of a
       * string, and strict validation rejects that on every property that is
       * not one: `"" is of type string, expected object for property
       * "addedTokens"` (abap2UI5-addons/popups sample_19, whose table type
       * lives in z2ui5_cl_popup_context). The shape above marks the same
       * variable unknown, so no binding path below it is judged either. */
      const foreign = !SCALAR_TYPE.test(t) && !t.startsWith('ty_');
      if (init && !foreign && !initWrites.has(v)) {
        if (initSeed.has(v)) {
          model[up(v)] = coerceScalar(initSeed.get(v), t);
          /* seeded only in some arms of a branch, and nothing declares a
           * start value: initial on the first display whenever the other
           * arm is taken (enum-bound-to-conditional-field) */
          if (!initSure.has(v) && decl.value == null) init.conditional.add(up(v));
        }
        else if (decl.value != null) model[up(v)] = coerceScalar(decl.value, t);
        else {
          model[up(v)] = scalarDefault(t);
          // nothing on the start path gives it a value: initial on first display
          init.initial.add(up(v));
        }
      } else if (scalarSeed.has(v)) {
        model[up(v)] = coerceScalar(scalarSeed.get(v), t);
      } else if (decl.value != null) {
        model[up(v)] = coerceScalar(decl.value, t);
      } else {
        const d = derivedSeed.find((s) => s.target === v);
        const rows = d && tableSeed.has(d.table)
          ? parseRows(tableSeed.get(d.table),
            (vars.get(d.table)?.kind === 'table' && (types.structs.has(vars.get(d.table).type)
              ? vars.get(d.table).type : types.tables.get(vars.get(d.table).type))) || '', types)
          : null;
        const seeded = rows?.[d.index - 1]?.[up(d.field)];
        if (seeded !== undefined) model[up(v)] = seeded;
        else if (!foreign) model[up(v)] = scalarDefault(t);
      }
    }
  }
  return Object.defineProperty(model, '__scalars', { value: scalars });
}

/* Mirror the runtime's omit_initial semantics in the RENDER model: a field
 * listed in omit_initial_paths (or any field, under the blanket flag) whose
 * value is initial is not serialized at all, so the control keeps its own
 * default — which is the whole point of the parameter, and exactly what the
 * mock model used to get wrong: it handed the renderer the seeded `''` and
 * strict mode rejected it on the first enum property. The SHAPE keeps every
 * field, so binding paths stay judgeable — the same split unseeded tables
 * already have. */
export function applyOmit(model, bindMeta) {
  const initial = (v) => v === '' || v === 0 || v === false;
  const strip = (row, meta) => {
    if (!row || typeof row !== 'object') return;
    for (const k of Object.keys(row)) {
      if ((meta.omitAll || meta.omitPaths.has(k)) && initial(row[k])) delete row[k];
    }
  };
  for (const [root, meta] of bindMeta) {
    if (!meta.omitAll && !meta.omitPaths.size) continue;
    const value = model[root];
    if (Array.isArray(value)) for (const row of value) strip(row, meta);
    else if (value && typeof value === 'object') strip(value, meta);
    else if (meta.omitAll && initial(value)) delete model[root];
  }
}

/** Every DATA the class declares, with its type settled as far as this
 *  source shows it: a named table type read as a table, a borrowed type
 *  (`LIKE LINE OF`, `LIKE a-b`) followed to its lender. */
export function declaredVars(content, classIndex = null) {
  const types = parseTypes(content, classIndex);
  const vars = parseData(content);
  /* A DATA declared with a NAMED table type is a table too:
   *   TYPES ty_t_x TYPE STANDARD TABLE OF ty_s_x WITH EMPTY KEY.
   *   DATA  t_x    TYPE ty_t_x.
   * parseData only sees the inline `STANDARD TABLE OF` form, so without this
   * the model gets a scalar '' where the view binds an aggregation - and every
   * relative binding in that aggregation's template then looks contextless. */
  for (const [name, decl] of vars) {
    if (decl.kind !== 'table' && (types.tables.has(decl.type) || SCALAR_TABLE_TYPE.test(decl.type))) {
      vars.set(name, { kind: 'table', type: decl.type });
    }
  }
  resolveBorrowed(vars, types);
  return { types, vars };
}

/* Two views of the same data, for two different jobs.
   *
   * `model` is what the RENDERER gets: only what a seed actually sets. A
   * field the class fills in code (a LOOP in model_init) cannot be followed
   * statically, and inventing an empty string for it makes UI5's strict mode
   * reject a perfectly good view - `state=""` is not a ValueState.
   *
 * `modelShape` is what the property gate ASKS ABOUT: every declared field
 * of every declared structure, so a binding path can be judged against
 * what the row HAS rather than against what the seed happened to set.
 *
 * (Kept as its own function so the two pictures are always built from the
 * same parse of the class.) */
export function deriveModel(content, boundVars, notes, classIndex = null) {
  const { types, vars } = declaredVars(content, classIndex);
  const init = initPath(content);
  if (init) { init.initial = new Set(); init.conditional = new Set(); }
  return {
    model: buildModel(content, boundVars, types, vars, notes),
    modelShape: buildModel(content, boundVars, types, vars, [], true),
    init,
    initModel: init ? buildModel(content, boundVars, types, vars, [], false, init) : null,
    initModelShape: init ? buildModel(content, boundVars, types, vars, [], true, init) : null,
  };
}
