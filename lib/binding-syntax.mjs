/*
 * binding-syntax — does UI5 PARSE this attribute value?
 *
 * The page bootstraps with complex binding syntax, so every property and
 * aggregation attribute goes through sap/ui/base/BindingParser before the
 * control sees it, and a value it cannot parse is not "an unbound property":
 * the parser throws, XMLTemplateProcessor rethrows, and the whole view fails
 * to load ("Error found in View … SyntaxError: Unexpected }"). The render
 * gate sees exactly that; this reader is the same verdict without a browser,
 * for the runs that have none - `--no-render`, an editor's live check, the
 * web build.
 *
 * It follows three functions of OpenUI5 (1.154, and unchanged in what is
 * read here since the expression binding was introduced):
 *
 *   BindingParser.complexParser    the scan for an unescaped `{`, and what
 *                                  follows it: `{=` / `{:=` an expression,
 *                                  `{ name :` a binding-info object,
 *                                  anything else a path up to the next `}`
 *   ExpressionParser.parse         the tokenizer and the top-down operator
 *                                  precedence parser of `{= … }` - the
 *                                  binding powers below are its own
 *   JSTokenizer.parseJS            the relaxed JSON of a binding-info object
 *                                  and of an embedded `${ … }` with one
 *
 * SYNTAX only. Nothing is evaluated and no name is resolved: a formatter
 * that does not exist, a model nobody set, a global the expression may not
 * use are other rules' business (rule 5 - "unknown" is not "missing"). And
 * only what the parser REJECTS: where a newer release added a check that an
 * older one did not make (a duplicate key in an object), this reader stays
 * with the older one, so that a finding holds on every release.
 *
 * bindingSyntaxError( value ) answers null, or `{ reason, at, expression }`:
 * the parser's own reason in a few words, the offset into the value, and
 * whether the part that failed is an expression binding.
 */

class Fail extends Error {
  constructor(reason, at) {
    super(reason);
    this.at = at;
  }
}

const isNameChar = (c) => c !== undefined && /[\w$]/.test(c);
const isDigit = (c) => c !== undefined && c >= '0' && c <= '9';
const white = (s, i) => {
  while (i < s.length && s[i] <= ' ') i++;
  return i;
};
const show = (c) => (c === undefined ? 'the end of the value' : `'${c}'`);

// ---------------------------------------------------------------- JSTokenizer

const ESCAPEE = new Set(['"', "'", '\\', '/', 'b', 'f', 'n', 'r', 't']);

/** `s[i]` opens a string; the index behind its closing quote. */
function jsString(s, i) {
  const quote = s[i];
  for (let k = i + 1; k < s.length; k++) {
    const c = s[k];
    if (c === quote) return k + 1;
    if (c !== '\\') continue;
    k++;
    if (s[k] === 'u') {
      // up to four hex digits; the first character that is none is consumed with them
      for (let n = 0; n < 4; n++) {
        k++;
        if (!/[0-9a-f]/i.test(s[k] ?? '')) break;
      }
    } else if (!ESCAPEE.has(s[k])) {
      throw new Fail('a string with an escape UI5 does not know', k);
    }
  }
  throw new Fail('a string that is never closed', i);
}

/** A number at `s[i]`; the index behind it. */
function jsNumber(s, i) {
  let k = i;
  if (s[k] === '-') k++;
  while (isDigit(s[k])) k++;
  if (s[k] === '.') {
    k++;
    while (isDigit(s[k])) k++;
  }
  if (s[k] === 'e' || s[k] === 'E') {
    k++;
    if (s[k] === '-' || s[k] === '+') k++;
    while (isDigit(s[k])) k++;
  }
  if (!Number.isFinite(Number(s.slice(i, k)))) throw new Fail('a number that is none', i);
  return k;
}

/** A value of the relaxed JSON at or behind `s[i]`; the index behind it. */
function jsValue(s, i) {
  let k = white(s, i);
  const c = s[k];
  if (c === '{') {
    k = white(s, k + 1);
    if (s[k] === '}') return k + 1;
    while (k < s.length) {
      if (isDigit(s[k])) k = jsNumber(s, k);
      else if (s[k] === '"' || s[k] === "'") k = jsString(s, k);
      else if (isNameChar(s[k])) {
        // a bare name ends at a blank or at the colon, and at nothing else
        k++;
        while (isNameChar(s[k])) k++;
        if (s[k] !== ':' && !(s[k] <= ' ')) throw new Fail(`${show(s[k])} in the name of a key`, k);
      } else throw new Fail(`${show(s[k])} where a key is expected`, k);
      k = white(s, k);
      if (s[k] !== ':') throw new Fail(`${show(s[k])} where the ':' behind a key is expected`, k);
      k = white(s, jsValue(s, k + 1));
      if (s[k] === '}') return k + 1;
      if (s[k] !== ',') throw new Fail(`${show(s[k])} where ',' or '}' is expected`, k);
      k = white(s, k + 1);
    }
    throw new Fail('an object that is never closed', i);
  }
  if (c === '[') {
    k = white(s, k + 1);
    if (s[k] === ']') return k + 1;
    while (k < s.length) {
      k = white(s, jsValue(s, k));
      if (s[k] === ']') return k + 1;
      if (s[k] !== ',') throw new Fail(`${show(s[k])} where ',' or ']' is expected`, k);
      k = white(s, k + 1);
    }
    throw new Fail('an array that is never closed', i);
  }
  if (c === '"' || c === "'") return jsString(s, k);
  if (c === '-' || isDigit(c)) return jsNumber(s, k);
  for (const word of ['true', 'false', 'null']) if (s.startsWith(word, k)) return k + word.length;
  throw new Fail(`${show(c)} where a value is expected`, k);
}

// -------------------------------------------------------------- BindingParser

const OBJECT = /^\{\s*('|"|)[a-zA-Z$_][a-zA-Z0-9$_]*\1\s*:/;

/* What jsValue( ) accepted, as a value: the same walk, building. A string
 * comes back as it is written between its quotes - escapes are not decoded,
 * which is all a binding path needs. Only called on a text jsValue( ) has
 * been over, so nothing here can run off the end. */
function jsRead(s, i) {
  let k = white(s, i);
  const c = s[k];
  if (c === '{') {
    const obj = {};
    k = white(s, k + 1);
    if (s[k] === '}') return [obj, k + 1];
    for (;;) {
      let key;
      if (s[k] === '"' || s[k] === "'") {
        const end = jsString(s, k);
        key = s.slice(k + 1, end - 1);
        k = end;
      } else {
        const from = k;
        while (s[k] !== ':' && !(s[k] <= ' ')) k++;
        key = s.slice(from, k);
      }
      const [value, end] = jsRead(s, white(s, k) + 1);
      obj[key] = value;
      k = white(s, end);
      if (s[k] === '}') return [obj, k + 1];
      k = white(s, k + 1);
    }
  }
  if (c === '[') {
    const list = [];
    k = white(s, k + 1);
    if (s[k] === ']') return [list, k + 1];
    for (;;) {
      const [value, end] = jsRead(s, k);
      list.push(value);
      k = white(s, end);
      if (s[k] === ']') return [list, k + 1];
      k = white(s, k + 1);
    }
  }
  if (c === '"' || c === "'") {
    const end = jsString(s, k);
    return [s.slice(k + 1, end - 1), end];
  }
  if (c === '-' || isDigit(c)) {
    const end = jsNumber(s, k);
    return [Number(s.slice(k, end)), end];
  }
  if (s.startsWith('true', k)) return [true, k + 4];
  if (s.startsWith('false', k)) return [false, k + 5];
  return [null, k + 4];
}

/** The binding-info object a value IS - `{path: '/T', sorter: {path: 'NAME'}}`
 *  - as a plain object, or null: for a simple binding, an expression, a
 *  composite (text around the braces) and for anything UI5 would not parse. */
export function bindingInfoObject(value) {
  const s = String(value).trim();
  if (!OBJECT.test(s)) return null;
  try {
    if (jsValue(s, 0) !== s.length) return null;
    return jsRead(s, 0)[0];
  } catch {
    return null;
  }
}

/** The binding that opens at `s[i] === '{'`; the index behind it. */
function embedded(s, i) {
  if (OBJECT.test(s.slice(i))) return jsValue(s, i);
  const end = s.indexOf('}', i);
  if (end < 0) throw new Fail('a { that is never closed', i);
  return end + 1;
}

// ----------------------------------------------------------- ExpressionParser

const FIXED = ['===', '!==', '!', '||', '&&', '.', '(', ')', '{', '}', ':', ',', '?', '*', '/', '%', '+', '-', '<=', '<', '>=', '>', '[', ']'];
const IDENTIFIER = /^[a-z_$][a-z0-9_$]*/i;

/* The tokens of the expression that starts at `s[start]`, up to the end of
 * the value or the first character that starts none (the parser decides
 * what that means), and the index the tokenizer stopped at. A failure
 * inside a token is a token of its own, as in UI5: it only counts when the
 * parser gets that far. */
function tokenize(s, start) {
  const tokens = [];
  let k = start;
  try {
    for (;;) {
      k = white(s, k);
      const c = s[k];
      const at = k;
      if (c === undefined) break;
      let id;
      if ((c === '$' || c === '%') && s[k + 1] === '{') {
        id = 'BINDING';
        k = embedded(s, k + 1);
      } else if (/[a-z_$]/i.test(c)) {
        const name = IDENTIFIER.exec(s.slice(k))[0];
        id = name === 'true' || name === 'false' || name === 'null' ? 'CONSTANT'
          : name === 'in' || name === 'typeof' ? name : 'IDENTIFIER';
        k += name.length;
      } else if (isDigit(c) || (c === '.' && isDigit(s[k + 1]))) {
        id = 'CONSTANT';
        k = jsNumber(s, k);
      } else if (c === '"' || c === "'") {
        id = 'CONSTANT';
        k = jsString(s, k);
      } else {
        id = FIXED.find((t) => s.startsWith(t, k));
        if (!id) break;
        k += id.length;
      }
      tokens.push({ id, at, text: s.slice(at, k) });
    }
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    tokens.push({ id: 'ERROR', at: e.at, fail: e });
  }
  return { tokens, end: k };
}

/* left binding powers; a symbol without one ends the expression it follows */
const LBP = {
  ERROR: Infinity, '.': 18, '[': 18, '(': 17, '!': 15, typeof: 15, '*': 14, '/': 14, '%': 14, '+': 13, '-': 13,
  '<=': 11, '<': 11, '>=': 11, '>': 11, in: 11, '===': 10, '!==': 10, '&&': 7, '||': 6, '?': 4, '}': -1,
};
const INFIX = new Set(['*', '/', '%', '+', '-', '<=', '<', '>=', '>', 'in', '===', '!==', '&&', '||']);
const LAZY = new Set(['&&', '||']);

/** Parses the expression that starts at `s[start]`; the index it ends at.
 *  `names` collects every identifier read as a VALUE - not a member behind a
 *  dot, not the key of an object - and whether something is read from it. */
function expressionEnd(s, start, names = null) {
  const { tokens, end } = tokenize(s, start);
  let next = 0;
  const current = () => tokens[next];
  const unexpected = (t) => { throw new Fail(`unexpected ${t.text}`, t.at); };
  const advance = (expected) => {
    const t = tokens[next];
    if (expected && t?.id !== expected) {
      throw new Fail(`${t ? t.text : 'the end of the value'} where ${expected === 'IDENTIFIER' ? 'a name' : expected} is expected`, t ? t.at : s.length);
    }
    next++;
    return t;
  };
  /* what `oParser.current( ).id` reads where UI5 has run out of tokens - a
   * TypeError there, and no view either */
  const idHere = () => {
    if (!current()) throw new Fail('the expression ends where it is still open', s.length);
    return current().id;
  };
  const list = (close) => {
    for (let first = true; idHere() !== close; first = false) {
      if (!first) advance(',');
      // an array may leave an element out: [1, , 3]
      if (!(close === ']' && idHere() === ',')) expression(0);
    }
    advance(close);
  };
  const nud = (t) => {
    switch (t.id) {
      case 'IDENTIFIER':
        names?.push({ name: t.text, at: t.at, read: ['.', '[', '('].includes(current()?.id) });
        return;
      case 'BINDING': case 'CONSTANT': return;
      case 'ERROR': throw t.fail;
      case '(': expression(0); advance(')'); return;
      case '[': list(']'); return;
      case '!': case 'typeof': expression(15); return;
      case '+': case '-': expression(13); return;
      case '{':
        for (let first = true; idHere() !== '}'; first = false) {
          if (!first) advance(',');
          if (current()?.id === 'CONSTANT' && /^['"]/.test(current().text)) advance();
          else advance('IDENTIFIER');
          advance(':');
          expression(0);
        }
        advance('}');
        return;
      default: unexpected(t);
    }
  };
  const led = (t) => {
    if (t.id === 'ERROR') throw t.fail;
    if (t.id === '.') advance('IDENTIFIER');
    else if (t.id === '(') list(')');
    else if (t.id === '[') { expression(0); advance(']'); }
    else if (t.id === '?') { expression(3); advance(':'); expression(3); }
    else if (INFIX.has(t.id)) expression(LAZY.has(t.id) ? LBP[t.id] - 1 : LBP[t.id]);
    else unexpected(t); // `!` and `typeof` between two operands
  };
  function expression(rbp) {
    const t = advance();
    if (!t) throw new Fail('the expression ends where an operand is expected', s.length);
    nud(t);
    while (next < tokens.length && rbp < (LBP[current().id] ?? 0)) led(advance());
  }
  expression(0);
  return current() ? current().at : end;
}

// ------------------------------------------------------------------ the entry

/** Whether UI5's binding parser rejects `value`: null, or the reason in its
 *  own terms, the offset into the value and whether the part that failed is
 *  an expression binding. */
export function bindingSyntaxError(value) {
  const s = String(value);
  if (!s.includes('{')) return null;
  const fragments = /(\\[\\{}])|(\{)/g;
  let m;
  let expression = false;
  try {
    while ((m = fragments.exec(s)) !== null) {
      if (m[1]) continue; // an escaped brace or backslash is text
      const oneTime = s.startsWith(':=', m.index + 1);
      expression = oneTime || s[m.index + 1] === '=';
      if (expression) {
        const at = expressionEnd(s, m.index + (oneTime ? 3 : 2));
        if (s[at] !== '}') {
          throw new Fail(at < s.length ? `${show(s[at])} where an operator or the closing } is expected` : 'the closing } is missing', at);
        }
        fragments.lastIndex = at + 1;
      } else {
        fragments.lastIndex = embedded(s, m.index);
      }
    }
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    return { reason: e.message, at: e.at, expression };
  }
  return null;
}

/** Every binding-info object UI5 parses out of `value`, in order: the one the
 *  value is, those with text around them (`EUR {path: '/A', type: …}`) and
 *  those an expression embeds (`{= ${path: '/A', …} > 0 }`). Empty for a
 *  value without one and for a value UI5 would not parse. */
export function bindingInfoObjects(value) {
  const s = String(value);
  // the cheap half first: no `{ name :` anywhere, no object
  if (!/\{\s*['"]?[\w$]+['"]?\s*:/.test(s) || bindingSyntaxError(s)) return [];
  const out = [];
  const fragments = /\\[\\{}]|\{/g;
  let m;
  while ((m = fragments.exec(s)) !== null) {
    if (m[0] !== '{') continue;
    const at = m.index;
    const oneTime = s.startsWith(':=', at + 1);
    if (oneTime || s[at + 1] === '=') {
      const start = at + (oneTime ? 3 : 2);
      for (const t of tokenize(s, start).tokens) {
        if (t.id === 'BINDING' && OBJECT.test(t.text.slice(1))) out.push(jsRead(t.text, 1)[0]);
      }
      fragments.lastIndex = expressionEnd(s, start) + 1;
    } else {
      if (OBJECT.test(s.slice(at))) out.push(jsRead(s, at)[0]);
      fragments.lastIndex = embedded(s, at);
    }
  }
  return out;
}

/* JavaScript that reads as an expression and is none of UI5's: the parser
 * stops inside it, and "unexpected ." says less than the operator's name. */
const FOREIGN_SYNTAX = [[/^\?\./, '?.'], [/^\?\?/, '??'], [/^==(?!=)/, '=='], [/^!=(?!=)/, '!='], [/^`/, 'a `…` template'], [/^=(?!=)/, '=']];
function foreignSyntax(text) {
  const s = withoutStrings(text);
  for (let k = 0; k < s.length; k++) {
    if (s.startsWith('===', k) || s.startsWith('!==', k)) { k += 2; continue; }
    if (s.startsWith('<=', k) || s.startsWith('>=', k)) { k++; continue; }
    const hit = FOREIGN_SYNTAX.find(([re]) => re.test(s.slice(k, k + 4)));
    if (hit) return { name: hit[1], at: k };
  }
  return null;
}

/** The string literals of an expression blanked, offsets and quotes kept. */
export const withoutStrings = (s) => s.replace(/'(?:[^'\\]|\\[^])*'|"(?:[^"\\]|\\[^])*"/g, (m) => m[0] + ' '.repeat(m.length - 2) + m[0]);

/** An ARGUMENT of an event handler (`.eB(['X'], <text>)`), read the way UI5
 *  reads it when the event fires: EventHandlerResolver hands the whole
 *  handler to ExpressionParser. Answers
 *    `error`  null, or `{ reason, at }` - the handler throws, no event is sent
 *    `names`  the identifiers the expression takes a value from, each
 *             `{ name, at, read }`; `read` where something is read from it
 *  One argument text may carry several (`${…}, ${…}`), and a `)` too many
 *  ends the handler early without an error - UI5 ignores what follows. */
export function readEventArgument(text) {
  const s = String(text);
  const names = [];
  try {
    for (let k = 0; ;) {
      k = expressionEnd(s, k, names);
      if (k >= s.length || s[k] === ')') break;
      if (s[k] !== ',') throw new Fail(`${show(s[k])} where an operator or the end of the argument is expected`, k);
      k++;
    }
    // `${= … }`: the scan takes it for a path, and no model resolves it
    const nested = /\$\{:?=/.exec(withoutStrings(s));
    if (nested) throw new Fail('${= … } - the argument is an expression already', nested.index);
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    const foreign = foreignSyntax(s);
    return { error: foreign ? { reason: `${foreign.name} is not part of its syntax`, at: foreign.at } : { reason: e.message, at: e.at }, names };
  }
  return { error: null, names };
}

/** Do the braces and quotes of an argument close? The question the server
 *  asks (`ui5_check_braces_balanced`) before it writes an argument into the
 *  handler as an expression: what does not close travels as text. */
export function argumentCloses(text) {
  let depth = 0;
  let quote = null;
  const s = String(text);
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (quote) {
      if (c === '\\') k++;
      else if (c === quote) quote = null;
    } else if (c === "'" || c === '"') quote = c;
    else if (c === '{') depth++;
    else if (c === '}' && --depth < 0) return false;
  }
  return depth === 0 && quote === null;
}

/** Why UI5 cannot write an edit back through this binding, or null where it
 *  can (or the value is no binding, or none UI5 parses):
 *    'expression'  `{= … }` - its result belongs to no path
 *    'composite'   text around a binding, or two of them: `{A} {B}`, `EUR {A}`
 *    'formatter'   a binding info with a `formatter`
 *  UI5 switches each of them to OneWay, whatever the model's default is. A
 *  `parts` list WITHOUT a formatter is not among them: that one stays
 *  two-way. `mode: 'OneWay'` is not either - there the author says so. */
export function oneWayReason(value) {
  const s = String(value);
  if (bindingSyntaxError(s)) return null;
  const text = s.replace(/\\[\\{}]/g, '  ');
  if (!text.includes('{')) return null;
  if (/\{:?=/.test(text)) {
    /* `{= '{' + ${field>NAME} + '}' }`: an expression that WRITES a binding.
     * XML templating evaluates it before the view is created and puts the
     * result in its place (XMLPreprocessor), and what the control is bound
     * with is `{NAME}` - two-way like any other (samples app 173). */
    return (s.match(/'(?:[^'\\]|\\[^])*'|"(?:[^"\\]|\\[^])*"/g) ?? []).some((lit) => lit.includes('{')) ? null : 'expression';
  }
  const info = bindingInfoObject(s);
  if (info) return info.formatter ? 'formatter' : null;
  return /^\{[^{}]*\}$/.test(text) ? null : 'composite';
}
