/*
 * operand-type — the built-in ABAP type behind ONE data object, as far as
 * the class's own source says it.
 *
 * `mv_count`, `me->ms_row-qty`, `<row>-qty` over a `LOOP AT mt_rows`,
 * `lr_row->qty`, `sy-tabix`, `'Save'(001)`, `100`. Everything else - a call,
 * a calculation, a constructor - is not a data object and answers null, and
 * so does a name whose type this source does not declare (a DDIC type,
 * another class's): unknown is not a type (AGENTS.md, rule 5).
 */
import { declaredTypesOf } from './reconstruct-model.mjs';

/* The families a formal parameter is checked against. `flag` is apart from
 * `c`: an ABAP boolean has rules of its own. */
const FAMILY = [
  ['string', /^(?:string|sstring)$/],
  ['i', /^(?:i|int4)$/],
  ['int', /^(?:int1|int2|int8)$/],
  ['p', /^(?:p|timestampl?|tzntstmp[sl])$/],
  ['f', /^f$/],
  ['decfloat', /^decfloat(?:16|34)$/],
  ['n', /^(?:n|numc\d*)$/],
  ['d', /^(?:d|dats|datum|sydatum)$/],
  ['t', /^(?:t|tims|uzeit|syuzeit)$/],
  ['flag', /^(?:abap_bool|abap_boolean|xsdboolean|flag|xfeld|boole_d)$/],
  ['c', /^(?:c|char\d*|text\d+|spras|sylangu|sysuuid_c(?:22|32|36))$/],
];

const SYSTEM_FIELDS = new Map([
  ...['tabix', 'index', 'subrc', 'tfill', 'tleng', 'dbcnt', 'fdpos', 'linno', 'colno'].map((n) => [n, 'i']),
  ...['uname', 'langu', 'mandt', 'sysid', 'host', 'tcode', 'repid', 'cprog', 'title', 'opsys', 'dbsys', 'saprl',
    'msgid', 'msgty', 'msgv1', 'msgv2', 'msgv3', 'msgv4', 'zonlo'].map((n) => [n, 'c']),
  ['msgno', 'n'], ['datum', 'd'], ['datlo', 'd'], ['uzeit', 't'], ['timlo', 't'],
]);

const INTEGER_FUNCTIONS = new Set(['LINES', 'STRLEN', 'NUMOFCHAR', 'XSTRLEN']);
const TEXT_SYMBOL = /^(?:'(?:[^']|'')*'\s*\(\s*\w{3}\s*\)|text-\w{3})$/i;
const OPERAND = /^(?:me->)?(<\w+>|\w+)((?:(?:-|->)\w+)*)$/i;
// `mv_date+4(2)`, `mv_code(3)` - a part of a character-like field keeps its type
const SUBFIELD = /^(.*?[\w>])(?:\+\w+)?\(\s*\w+\s*\)$/;
const SUBFIELD_OF = new Set(['c', 'n', 'd', 't']);
const TABLE_TYPE = /^(?:(?:standard|sorted|hashed)\s+)?table of ([\w/]+(?:(?:=>|~)[\w/]+)?)(?:\s|$)/i;
// where the operand behind LOOP AT / READ TABLE ends
const TABLE_READ_ENDS = new Set(['INTO', 'ASSIGNING', 'REFERENCE', 'WHERE', 'WITH', 'FROM', 'INDEX', 'USING', 'STEP', 'TO', 'BINARY', 'TRANSPORTING']);

export function operandTypes(model) {
  /* Two classes in one source: whose `count` an operand is, this reader does
   * not tell apart. And a type name declared twice - a method's own `TYPES
   * ty_s_row` beside the class's - is two types. */
  const severalClasses = model.classes.filter((c) => c.part === 'definition').length > 1;
  let twice = null;
  const ambiguous = (type) => {
    if (!twice) {
      const seen = new Set();
      twice = new Set();
      for (const s of model.statements) {
        if (s.keyword !== 'TYPES') continue;
        for (const m of model.code.slice(s.start, s.end).matchAll(/(?:\bBEGIN\s+OF|^\s*TYPES\s*:?|,)\s*(?!(?:BEGIN|END)\s+OF\b)(\w+)/gi)) {
          const name = m[1].toLowerCase();
          if (seen.has(name)) twice.add(name);
          seen.add(name);
        }
      }
    }
    return twice.has(type);
  };
  let declared = null;
  const types = () => (declared ??= declaredTypesOf(model.source, { untyped: true })
    ?? { structs: new Map(), tables: new Map(), scalars: new Map() });

  const rowOf = (type) => {
    if (!type) return null;
    if (ambiguous(type)) return null;
    const inline = TABLE_TYPE.exec(type);
    return inline ? inline[1].toLowerCase() : types().tables.get(type) ?? null;
  };

  /* An inline declaration says its type on the other side of the `=`, or in
   * the table its statement reads. Only shapes with one answer are read. */
  const inlineType = (decl, depth) => {
    const s = model.statements.find((x) => decl.start >= x.start && decl.start < x.end);
    if (!s) return null;
    const toks = s.tokens.filter((t) => t.kind !== 'pragma');
    const at = toks.findIndex((t) => t.start === decl.start);
    if (at === 2 && toks[4]?.text === '=') {
      const rhs = toks.slice(5);
      if (!rhs.length) return null;
      const last = rhs[rhs.length - 1];
      // `NAME( … )` is the whole right-hand side: its `)` is the last token
      const whole = (open) => {
        if (rhs[open]?.text !== '(') return false;
        let level = 0;
        for (let k = open; k < rhs.length; k++) {
          if (rhs[k].text === '(') level++;
          else if (rhs[k].text === ')' && --level === 0) return rhs[k] === last;
        }
        return false;
      };
      if (INTEGER_FUNCTIONS.has(rhs[0].upper)) return whole(1) ? 'i' : null;
      if (rhs[0].upper === 'CONV' || rhs[0].upper === 'VALUE') return whole(2) && rhs[1].kind === 'word' ? rhs[1].text.toLowerCase() : null;
      const text = model.src.slice(rhs[0].start, last.end);
      const row = /^((?:me->)?\w+)\[[^[\]]*\]$/.exec(text);
      if (row) return rowOf(rawType(row[1], decl.start, depth + 1));
      return rawType(text, decl.start, depth + 1);
    }
    const loop = s.keyword === 'LOOP' && toks[1]?.upper === 'AT';
    if (!loop && !(s.keyword === 'READ' && toks[1]?.upper === 'TABLE')) return null;
    // `GROUP BY … INTO DATA(group)` is no row of the table
    if (toks.some((t) => t.upper === 'GROUP')) return null;
    const end = toks.findIndex((t, k) => k > 2 && TABLE_READ_ENDS.has(t.upper));
    if (end < 0) return null;
    const row = rowOf(rawType(model.src.slice(toks[2].start, toks[end - 1].end), decl.start, depth + 1));
    if (!row) return null;
    return toks[at - 3]?.upper === 'INTO' && toks[at - 4]?.upper === 'REFERENCE' ? `ref to ${row}` : row;
  };

  /* The type as declared: `i`, `ty_s_row`, `standard table of ty_s_row …`,
   * `ref to ty_s_row`. */
  const rawType = (text, at, depth = 0) => {
    if (depth > 5) return null;
    if (/^\d+$/.test(text)) return 'i';
    const m = OPERAND.exec(text);
    if (!m) return null;
    const system = /^(?:sy|syst)-(\w+)$/i.exec(text);
    if (system) return SYSTEM_FIELDS.get(system[1].toLowerCase()) ?? null;
    const selectors = [...m[2].matchAll(/(->|-)(\w+)/g)].map((x) => [x[1], x[2].toLowerCase()]);
    if (severalClasses) return null;
    const decl = /^me->/i.test(text) ? model.attribute(m[1]) : model.resolve(m[1], at);
    // a structure declared in the method: its components are not read here
    if (!decl || (decl.structure && decl.origin === 'local')) return null;
    let type = decl.structure ? decl.name
      : decl.type || (decl.kind === 'inline' || decl.kind === 'field-symbol' ? inlineType(decl, depth) : null);
    for (const [selector, field] of selectors) {
      if (!type) return null;
      if (selector === '->') {
        const ref = /^ref to ([\w/]+)$/i.exec(type);
        if (!ref) return null;
        type = ref[1].toLowerCase();
      }
      if (ambiguous(type)) return null;
      type = types().structs.get(type)?.find((f) => f.name?.toLowerCase() === field)?.type?.toLowerCase() ?? null;
    }
    return type;
  };

  /** `{ family, textSymbol }` of the data object written as `text` at offset
   *  `at`, or null. */
  return function familyOf(text, at) {
    if (TEXT_SYMBOL.test(text)) return { family: 'c', textSymbol: true };
    if (/^-?\d+$/.test(text)) return { family: 'i', number: true };
    const part = SUBFIELD.exec(text);
    let type = rawType(part ? part[1] : text, at);
    if (!type || ambiguous(type)) return null;
    /* a type of the class that names a built-in (`TYPES ty_code TYPE c LENGTH
     * 4`), or a component's `c LENGTH 4` */
    type = (types().scalars.get(type) ?? type).replace(/\s+(?:length|decimals|value|read-only)\s[\s\S]*$/i, '');
    const family = FAMILY.find(([, re]) => re.test(type))?.[0];
    if (!family || (part && !SUBFIELD_OF.has(family))) return null;
    return { family };
  };
}
