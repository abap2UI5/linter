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
import { scrub, parenRegion, topSplit, blankPragmas, blankLiterals } from './abap.mjs';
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

/* What ONE element of a declaring statement says - `name [( n )] TYPE type
 * [LENGTH n] [DECIMALS n] [VALUE v] [READ-ONLY]`, as elementsOf( ) hands it
 * out - as `{ name, type, like, value }`, name and type in lower case, or
 * null for one that declares no name. Read from its tokens, so none of the
 * spellings ABAP allows can hide it: a pragma or a comment in the middle, a
 * type on the next line, a length that is a constant, a VALUE that is one.
 * The regular expression this replaced knew a list of spellings and DROPPED
 * every other field from its structure - and a dropped field is not a gap in
 * the model but a false statement about it: "the rows have no such field" on
 * a field declared two lines above.
 *
 * `type` is the type as one phrase with single blanks (`ty_s_row`,
 * `zcl_x=>ty_s`, `seqg3-gname`, `ref to data`, `standard table of ty_s_row`,
 * `line of ty_t_rows`) without its key clause; `like` says that it names a
 * data object. `value` is the text behind VALUE. A name without any type is
 * the `c` of ABAP's implicit typing. */
function declarationOf(el, content) {
  // a RAP component (`%cid`) is two tokens: the `%` and the name
  const first = el[0]?.text === '%' ? 1 : 0;
  if (el[first]?.kind !== 'word') return null;
  const name = content.slice(el[0].start, el[first].end).toLowerCase();
  const is = (k, ...words) => el[k]?.kind === 'word' && words.includes(el[k].upper);
  let k = first + 1;
  if (el[k]?.text === '(') { while (k < el.length && el[k].text !== ')') k++; k++; }
  const like = is(k, 'LIKE');
  const typed = like || is(k, 'TYPE');
  let type = 'c';
  if (typed) {
    const from = ++k;
    // the first word, and the one behind OF or TO, is a name whatever it says
    while (k < el.length && (k === from || is(k - 1, 'OF', 'TO')
      || !is(k, 'LENGTH', 'DECIMALS', 'VALUE', 'READ-ONLY', 'WITH', 'INITIAL', 'OCCURS'))) k++;
    type = el.slice(from, k).map((t) => t.text).join(' ').replace(/ ?(=>|->|~) ?/g, '$1').toLowerCase();
  }
  const table = /^(?:(?:standard|sorted|hashed) )?table\b/.test(type);
  while (!table && k < el.length && !is(k, 'VALUE')) k++;
  const last = is(el.length - 1, 'READ-ONLY') ? el.length - 2 : el.length - 1;
  const value = !table && is(k, 'VALUE') && last > k ? content.slice(el[k + 1].start, el[last].end) : undefined;
  return { name, type, like, value };
}

/* The structures a source declares - `name -> [{ name, type }]`, the name in
 * lower case -, read in ONE pass over the statements of the shared model
 * (lib/abap-model.mjs). ABAP writes a structure as a chain, as one statement
 * per component, and as any mixture of the two, and the mixture is the
 * ordinary way to write one with an include, which cannot stand in a chain:
 *
 *   TYPES: BEGIN OF ty_s_row,
 *            id TYPE string.
 *            INCLUDE TYPE ty_s_address.
 *   TYPES:   note TYPE string,
 *          END OF ty_s_row.
 *
 * Two regular expressions read the pure forms, one each; here the include of
 * the mixture contributed nothing, so every included field was "no such
 * field" (as it was with `AS grp RENAMING WITH SUFFIX _x`, with a qualified
 * or namespaced name, over two lines).
 *
 * An included structure's fields land FLAT (`row-street`, not
 * `row-ty_s_address-street`), so an include is kept as a placeholder and
 * replaced once every structure is known - it may name one declared further
 * down.
 *
 * A structure INSIDE another one (`BEGIN OF s_details, … END OF s_details,`)
 * names no type: it is filed as a structure of its own and left behind as a
 * field naming it. That name is generated, not derived: ABAP lets the SAME
 * name repeat at every level (sample 138 nests seven `ms_data2` inside one
 * another), so a name built from parent + child would have each level
 * overwrite the one below. Nothing outside reads these names, they only have
 * to be unique; the counter is per parse, so the same source always gives
 * the same names.
 *
 * An enumeration (`BEGIN OF ENUM ty_e`) is a list of values, no structure:
 * its elements belong to nobody. */
const DECLARES_STRUCTURE = new Set(['TYPES', 'DATA', 'CLASS-DATA', 'CONSTANTS', 'STATICS']);
const ENDS_DECLARATIONS = new Set(['CLASS', 'ENDCLASS', 'INTERFACE', 'ENDINTERFACE', 'METHOD', 'ENDMETHOD']);
function structuresOf(content) {
  const structs = new Map();
  const open = []; // the structures not closed yet, innermost last
  let nested = 0;
  for (const st of abapModel(content).statements) {
    // a BEGIN OF nobody closes ends with what it stands in
    if (ENDS_DECLARATIONS.has(st.keyword)) { open.length = 0; continue; }
    const include = st.keyword === 'INCLUDE';
    if (include ? !open.length : !DECLARES_STRUCTURE.has(st.keyword)) continue;
    for (const el of elementsOf(st)) {
      const is = (k, w) => el[k]?.kind === 'word' && el[k].upper === w;
      const top = open[open.length - 1];
      if (include) {
        // INCLUDE { TYPE | STRUCTURE } [LINE OF] name [AS grp] [RENAMING WITH SUFFIX _x]
        if (!top?.fields || !(is(0, 'TYPE') || is(0, 'STRUCTURE'))) continue;
        const as = el.findIndex((t, k) => k > 1 && (is(k, 'AS') || is(k, 'RENAMING')));
        const suffix = el.findIndex((t, k) => k > 1 && is(k, 'SUFFIX'));
        const name = el.slice(1, as < 0 ? el.length : as).map((t) => t.text).join(' ').replace(/ ?(=>|->|~) ?/g, '$1').toLowerCase();
        top.fields.push({ include: name, suffix: suffix > 0 ? el[suffix + 1]?.text.toLowerCase() ?? '' : '' });
      } else if (is(0, 'BEGIN') && is(1, 'OF') && el[2]?.kind === 'word') {
        if (is(2, 'ENUM') && el[3]?.kind === 'word') { open.push({ fields: null }); continue; }
        const name = el[2].text.toLowerCase();
        const fields = [];
        const key = top?.fields ? `nested__${nested++}` : name;
        if (top?.fields) top.fields.push({ name: el[2].text, type: key });
        // the class's own stands first: a method's TYPES of that name is local to it
        if (!structs.has(key)) structs.set(key, fields);
        open.push({ fields });
      } else if (is(0, 'END') && is(1, 'OF')) open.pop();
      else if (top?.fields) {
        const d = declarationOf(el, content);
        if (d) top.fields.push({ name: content.slice(el[0].start, el[0].start + d.name.length), type: d.like ? `like ${d.type}` : d.type });
      }
    }
  }
  return structs;
}

function parseTypes(content, classIndex = null) {
  const structs = structuresOf(content); // ty_s_x -> [{name, type}]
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
   * scalar - an alias of one (`TYPES ty_b TYPE ty_title`) followed. */
  const scalars = new Map();
  const aliases = [];
  /* A structure that includes one the class does not declare - a DDIC
   * table (`INCLUDE TYPE z2ui5_t_11.`), another class's type - has fields
   * this source cannot list. It is OPEN: the fields it does list are still
   * read, but it is never a complete shape, so no path into it is reported
   * as missing (rule 5, "unknown is not missing"). The include used to
   * contribute nothing, which made a row of `INCLUDE TYPE z2ui5_t_11` plus
   * two fields a row of exactly those two, and every bound DDIC field of it
   * an unknown-binding-path (abap2UI5-addons/layout-management). */
  const open = new Set();
  for (const el of declarationTokens(content, /^TYPES$/i)) {
    const d = declarationOf(el, content);
    if (!d) continue;
    const row = !d.like && TABLE_ROW.exec(d.type);
    if (row) { if (!tables.has(d.name)) tables.set(d.name, row[1]); }
    else if (/^range of\b/.test(d.type)) tables.set(d.name, d.type); // rows of no name
    else if (!d.like && SCALAR_TYPE.test(d.type)) scalars.set(d.name, d.type);
    else aliases.push([d.name, d.like ? `like ${d.type}` : d.type]);
  }
  /* The structures, as far as this source declares them - before those of
   * other classes are copied in, whose own names mean nothing here. */
  const own = [...structs.keys()];
  const ownTables = [...tables.keys()];
  /* The types this class names in ANOTHER class or interface of the run
   * (`s_db TYPE z2ui5_cl_sql_history_api=>ty_s_entry`), copied in under the
   * name the class writes - before the aliases, so `TYPES ty_a TYPE
   * zcl_x=>ty_s.` follows them too. A type whose owner is not among the
   * sources stays unresolved and its shape unknown (see unknownFieldsOf). */
  if (classIndex) importForeignTypes(content, { structs, tables, open, scalars }, classIndex);
  const settle = typeSettler({ structs, tables });
  const named = new Map(aliases);
  const included = (name) => {
    // an include may name an alias or `LINE OF` a table type
    for (let k = 0; k < 15 && !structs.has(name); k++) {
      const next = named.get(name) ?? settle(name);
      if (next === name) return null;
      name = next;
    }
    return structs.has(name) ? name : null;
  };
  const resolveIncludes = (name, depth = 0) => {
    const fields = structs.get(name);
    if (depth > 15 || !fields.some((f) => f.include)) return fields;
    const out = [];
    for (const f of fields) {
      if (!f.include) { out.push(f); continue; }
      const from = included(f.include);
      if (from === name) continue; // a structure cannot include itself
      if (from === null) { open.add(name); continue; }
      for (const g of resolveIncludes(from, depth + 1)) if (!g.include) out.push(f.suffix ? { ...g, name: g.name + f.suffix } : g);
      if (open.has(from)) open.add(name);
    }
    structs.set(name, out);
    return out;
  };
  for (const name of own) resolveIncludes(name);
  for (const name of ownTables) tables.set(name, settle(tables.get(name)));
  for (const name of own) for (const f of structs.get(name)) f.type = settle(f.type);
  for (let round = 0; round < 3; round++) {
    for (const [alias, written] of aliases) {
      const target = settle(written);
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
      const m = f.type && !tables.has(f.type) && TABLE_ROW.exec(f.type);
      if (m) tables.set(f.type, settle(m[1]));
    }
  }
  return { structs, tables, open, scalars, settle };
}

/* A type that is a PART of another one, followed to what it names:
 *   `line of ty_t_rows`        the row of the table
 *   `ty_s_screen-filter`       a component, any number of levels down
 *   `like ms_x`, `like ms_x-a` the data object, when it is an inline structure
 *                              (`DATA: BEGIN OF ms_x, …`: the one data object
 *                              that is in `structs`, under its own name)
 *   `like table of ms_x`       a table of that
 * Whatever this source does not show comes back as it is written - a phrase
 * no class declares, so "type unknown" to everyone who asks. */
const typeSettler = ({ structs, tables }) => function settle(type, depth = 0) {
  if (!type || depth > 15) return type;
  if (type.startsWith('like ')) {
    const of = type.slice(5);
    const row = TABLE_ROW.exec(of);
    const lender = (row ? row[1] : of).split('-')[0];
    return structs.has(lender) ? settle(of, depth + 1) : type;
  }
  if (type.startsWith('line of ')) {
    const row = tables.get(settle(type.slice(8), depth + 1));
    return row ? settle(row, depth + 1) : type;
  }
  const at = type.indexOf('-');
  if (at > 0 && /^\w+(?:(?:=>|~)\w+)?(?:-\w+)+$/.test(type)) {
    let cur = type.slice(0, at);
    for (const step of type.slice(at + 1).split('-')) {
      cur = structs.get(cur)?.find((f) => f.name?.toLowerCase() === step)?.type;
      if (!cur) return type;
      cur = settle(cur, depth + 1);
    }
    return cur;
  }
  return type;
};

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
 * row …`, group 1 the row type, when that is one name. */
const INLINE_TABLE = /^(?:(?:standard|sorted|hashed)\s+)?table\s+of\s+((?:(?:\/\w+\/)?\w+(?:=>|~))?(?:\/\w+\/)?\w+)\b(?!-|\s+to\b)/i;

/* The same of a declaration (declarationOf( )), group 1 the whole row type:
 * `ty_s_row`, `ref to data`, `ty_s_screen-filter`. The table category is
 * optional: `TYPE TABLE OF` is a standard table. */
const TABLE_ROW = /^(?:(?:standard|sorted|hashed) )?table of (.+)$/;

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
  return declarationTokens(content, keyword).map((el) => content.slice(el[0].start, el[el.length - 1].end));
}

/** The same elements as the tokens of the shared model, pragmas left out -
 *  what declarationOf( ) reads. */
function declarationTokens(content, keyword) {
  const out = [];
  let depth = 0;
  for (const stmt of abapModel(content).statements) {
    if (!stmt.keyword || !keyword.test(stmt.keyword)) continue;
    // `DATA(x) = …` is an inline declaration inside an expression, not a chain
    const next = stmt.tokens[1];
    if (!stmt.chained && next?.kind === 'op' && next.text === '(') continue;
    for (const toks of elementsOf(stmt)) {
      if (!toks.length) continue;
      const of = toks[1]?.upper === 'OF';
      if (of && toks[0].upper === 'BEGIN') { if (depth === 0) out.push(toks); depth++; continue; }
      if (of && toks[0].upper === 'END') { depth = Math.max(0, depth - 1); continue; }
      if (depth === 0) out.push(toks);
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
    else if (decl.runtime) note(name, false);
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
 * table type, then `READ-ONLY`, then a constant behind LENGTH or VALUE. So
 * the declaration is read from its tokens (declarationOf( )), the reader the
 * components of a structure have, and no longer from a list of spellings.
 *
 * `value` is a VALUE that is a literal, or a constant of this source that
 * is one; `runtime` is set for any other (`VALUE zif_x=>c_state`): there is
 * a start value, and only the system knows it. */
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
const borrowedFrom = (d) => {
  const from = (how, lender) => {
    const [of, ...path] = lender.split('-');
    return { how, of, path };
  };
  if (d.type.startsWith('line of ')) return d.like ? from('line-of-data', d.type.slice(8)) : { how: 'line-of-type', of: d.type.slice(8) };
  if (!d.like) return null;
  const row = TABLE_ROW.exec(d.type);
  return row ? from('table-of-data', row[1]) : from('component', d.type);
};

/** Settles the declarations that borrow their type (see above), in place:
 *  `types` is parseTypes( )'s, `vars` parseData( )'s with the named table
 *  types already read as tables. A lender this source does not show leaves
 *  the declaration as it is - of a type nobody here declares. */
function resolveBorrowed(vars, types) {
  const rowTypeOf = (type) => (types.structs.has(type) ? type : (types.tables.get(type) ?? null));
  const known = (type) => types.structs.has(type) || types.tables.has(type) || types.scalars?.has(type) || SCALAR_TYPE.test(type);
  const as = (type) => ({ kind: types.tables.has(type) || SCALAR_TABLE_TYPE.test(type) ? 'table' : 'scalar', type });
  for (const [name, decl] of vars) {
    const b = decl.borrowed;
    if (!b) continue;
    /* the lender: another DATA, or an inline structure that is none
     * (`CONSTANTS: BEGIN OF gc_s, …`), which is its own type */
    const lender = b.how === 'line-of-type' ? null
      : vars.get(b.of) ?? (types.structs.has(b.of) ? { kind: 'scalar', type: b.of } : null);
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
    if (b.how === 'line-of-type') {
      const row = types.settle(`line of ${b.of}`);
      if (!row.startsWith('line of ')) type = row;
    } else if (!lender || lender.borrowed) type = null; // not shown, or itself not settled: one level, like `LIKE a`
    else if (b.how === 'line-of-data') {
      if (b.path.length) type = types.tables.get(below(b.path)) ?? null;
      else type = lender.kind === 'table' ? rowTypeOf(lender.type) ?? (known(lender.type) && !types.tables.has(lender.type) ? lender.type : null) : null;
    } else type = below(b.path);
    if (type === null || !known(type)) continue;
    vars.set(name, table ? { kind: 'table', type } : as(type));
  }
}

export function parseData(content) {
  const vars = new Map();
  const likes = [];
  // a name is the class's attribute first: a method's local of the same name
  // stands behind the definition and shadows it only there
  const seen = new Set();
  let constants = null;
  for (const el of declarationTokens(content, /^(?:CLASS-)?DATA$/i)) {
    /* An INLINE structure - `DATA: BEGIN OF message, … END OF message.` -
     * names no type at all: the variable and its structure are declared in
     * one go. parseTypes collects it under its own name, so the variable is
     * registered with itself as the type and every consumer that asks
     * `types.structs.has(decl.type)` resolves it like a named ty_s_. */
    const begin = el[0].upper === 'BEGIN' && el[1]?.upper === 'OF' && el[2]?.kind === 'word';
    const d = begin ? { name: el[2].text.toLowerCase() } : declarationOf(el, content);
    if (!d || seen.has(d.name)) continue;
    seen.add(d.name);
    if (begin) { vars.set(d.name, { kind: 'scalar', type: d.name }); continue; }
    // a reference is not model data: it stays undeclared on purpose -
    // binding-to-reference judges those
    if (/^ref to\b/.test(d.type)) continue;
    /* `DATA mt_range TYPE RANGE OF i.` - a table (of SIGN, OPTION, LOW, HIGH)
     * whose row type has no name: declared, a table, its rows not judged */
    if (/^range of\b/.test(d.type)) { vars.set(d.name, { kind: 'table', type: d.type }); continue; }
    const borrowed = borrowedFrom(d);
    if (borrowed) {
      vars.set(d.name, { kind: 'scalar', type: `${borrowed.how} ${borrowed.of}`, borrowed });
      if (d.like && /^\w+$/.test(d.type)) likes.push([d.name, d.type]);
      continue;
    }
    const row = TABLE_ROW.exec(d.type);
    if (row) { vars.set(d.name, { kind: 'table', type: row[1] }); continue; }
    const decl = { kind: 'scalar', type: d.type, value: undefined };
    vars.set(d.name, decl);
    if (d.value === undefined || /^IS\s+INITIAL$/i.test(d.value)) continue;
    constants ??= new Map(declarationTokens(content, /^CONSTANTS$/i).map((c) => declarationOf(c, content)).filter(Boolean).map((c) => [c.name, c.value]));
    const value = constants.get(d.value.toLowerCase()) ?? d.value;
    if (SEED_VALUE.test(value)) decl.value = value;
    else decl.runtime = true;
  }
  // `DATA b LIKE a` takes a's declaration, one level deep
  for (const [name, other] of likes) {
    const lender = vars.get(other);
    if (lender && !lender.borrowed) vars.set(name, { ...lender, value: undefined, runtime: undefined });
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

/* Whether an attribute the class does not declare may be declared elsewhere:
 * every one when the class has a superclass, the names of its ALIASES
 * otherwise. Any other undeclared name is a mistake or a shape the reader
 * missed, and keeps its note. */
function declaredElsewhere(content) {
  const model = abapModel(content);
  if (model.classes.some((c) => c.statement && !findWords(c.statement.tokens, ['INHERITING', 'FROM']).next().done)) return () => true;
  const aliases = new Set(model.statementsOf('ALIASES').flatMap(elementsOf).map((el) => el[0]?.text.toLowerCase()));
  return (name) => aliases.has(name);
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
  const elsewhere = declaredElsewhere(content);
  for (const bound of boundVars) {
    const v = bound.toLowerCase();
    const declared = vars.get(v);
    /* an attribute of the superclass, or an interface's under an alias: it
     * is declared, only not here. Mocked as a string, every component bound
     * below it was a path "the model has no such" (`ms_head-title` in a
     * subclass), and the '' it rendered with failed the first enum. */
    if (!declared && elsewhere(v)) { if (shape) model[up(v)] = markUnknownType({}); continue; }
    if (!declared) { notes.push(`bound variable ${bound} has no DATA declaration — mocked as string`); model[up(v)] = ''; continue; }
    /* typed by a scalar TYPES of another class of the run (`DATA mv_title
     * TYPE zcl_x=>ty_title`, ty_title a string there): the built-in it
     * names. Read as an unknown type it was an empty object in the shape,
     * and a collection-bound-to-property on every text it was bound to. */
    const builtin = declared.kind !== 'table' && types.scalars?.get(declared.type);
    const decl = builtin ? { ...declared, type: builtin } : declared;
    if (decl.kind === 'table') {
      const rowType = types.structs.has(decl.type) ? decl.type : (types.tables.get(decl.type) || decl.type);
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
    } else if (shape && !SCALAR_TYPE.test(decl.type)) {
      // type not declared in this class (DDIC entity, another class's type, a
      // `ty_` of the superclass or an enumeration):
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
      const foreign = !SCALAR_TYPE.test(t);
      if (init && !foreign && !initWrites.has(v)) {
        if (initSeed.has(v)) {
          model[up(v)] = coerceScalar(initSeed.get(v), t);
          /* seeded only in some arms of a branch, and nothing declares a
           * start value: initial on the first display whenever the other
           * arm is taken (enum-bound-to-conditional-field) */
          if (!initSure.has(v) && decl.value == null && !decl.runtime) init.conditional.add(up(v));
        }
        else if (decl.value != null) model[up(v)] = coerceScalar(decl.value, t);
        // a start value this source does not show: not initial, and the
        // render model leaves it out like every other runtime value
        else if (decl.runtime) { if (shape) model[up(v)] = scalarDefault(t); }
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
        else if (!foreign && (shape || !decl.runtime)) model[up(v)] = scalarDefault(t);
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
  for (const [name, written] of vars) {
    // `TYPE ty_s_screen-filter`, `TYPE TABLE OF ty_s_screen-filter`: the component's type
    const decl = written.borrowed ? written : { ...written, type: types.settle(written.type) };
    vars.set(name, decl);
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
