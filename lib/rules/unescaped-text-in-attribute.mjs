import { defineRule } from '../rule.mjs';
import { BINDING_VOCAB, DATA_NAME, NON_TEXT_TYPE, VERBATIM_ATTRIBUTE, staticAttributes } from '../abap-helpers.mjs';
import { abapModel } from '../abap-model.mjs';
import { methodSpans } from '../abap-source.mjs';
import { namedArgMarks, parenRegion, splitStatements, topSplit } from '../abap.mjs';
import { builderOfVerb } from '../builders.mjs';
import { operandTypes } from '../operand-type.mjs';
import { propertyDecl } from '../ui5-meta.mjs';

function check({ src, d, boolVars, report, data = null }) {
  /* The page bootstraps with complex binding syntax, so a `{` in an
   * attribute value is a BINDING to UI5, never text: a search string the user
   * typed, rendered into a title through `v =`, is resolved as a path into
   * the view model (or, as `{= … }`, evaluated as an expression) instead of
   * shown. The builder's `t` parameter is the way out: it applies
   * `escape_literal( )` to the whole value, so what carries data is written
   * as `a( t = … )` and what carries binding vocabulary stays on `v`.
   *
   * What is judged is the ORIGIN of the value, which is the half the roadmap
   * said no view-side test can see and which this one reads out of the class:
   *   - a `|…|` template that interpolates something (a bare `|text|` is a
   *     constant like a backtick literal) and shows no binding vocabulary,
   *   - a bare name (a variable, an attribute, a record field, a field symbol
   *     component) whose assignments in this class - every statement that
   *     writes the name, a seed row included - show no binding vocabulary. A
   *     name nothing in the class assigns is data by definition: a loop row,
   *     a public attribute the client writes back, a method parameter,
   *   - `CONV string( name )` and `name && \`literal\`` chains, judged by
   *     their names the same way.
   * Deliberately NOT judged: a literal or a chain of literals (a constant
   * needs no escaping, and the corpus writes thousands), a method call or a
   * COND/SWITCH (the origin is not one name), an ABAP boolean (that is
   * unconverted-abap-boolean's), and any value that carries the vocabulary
   * above - assembling a binding in a variable and passing it through `v` is
   * exactly what `v` is for, and reporting it would drown the finding that
   * matters. The corpus check is the guard: samples, samples-controls and
   * samples-stack report nothing under this rule after their migration.
   *
   * The fix is the parameter NAME, exactly like the boolean rule: `v`
   * becomes `t`, the value stays as written - the builder escapes it. */
  if (!d.textParam) return;

  /* every statement that writes a name: `name = …`, `DATA(name) = …`, a
   * `VALUE #( … name = … )` seed component, a `CONSTANTS name … VALUE …`,
   * and the statements that BUILD a string in place - `name &&= …`,
   * `CONCATENATE … INTO name`, `REPLACE … IN name WITH …`. Read per
   * statement so a multi-line template or COND is judged whole. A building
   * statement is marked `assembling`: a brace literal in it is a binding
   * being put together, not a value that happens to hold one. */
  const namesOf = (token) => {
    const t = token.replace(/^me->/i, '');
    const parts = t.split(/->|-/).map((p) => p.replace(/^<|>$/g, ''));
    return [parts[0], parts[parts.length - 1]];
  };
  const writes = new Map();
  const noteWrite = (name, text, assembling = false) => {
    const key = name.toLowerCase();
    if (!writes.has(key)) writes.set(key, []);
    writes.get(key).push({ text, assembling });
  };
  const noteTarget = (token, text, assembling) => {
    for (const name of new Set(namesOf(token).map((n) => n.toLowerCase()))) noteWrite(name, text, assembling);
  };
  const TARGET = String.raw`(?:DATA\(\s*)?((?:me->)?(?:<\w+>|\w+)(?:(?:-|->)\w+)*)`;
  const headWrite = new RegExp(String.raw`^\s*${TARGET}\s*(?:\)\s*)?(&&)?=(?![>=])`, 'i');
  const concatInto = new RegExp(String.raw`^\s*CONCATENATE\b[\s\S]*\bINTO\s+${TARGET}`, 'i');
  const replaceIn = new RegExp(String.raw`^\s*REPLACE\b[\s\S]*?\b(?:IN|OF)\s+${TARGET}\s+WITH\b|^\s*REPLACE\b[\s\S]*\bINTO\s+${TARGET}`, 'i');
  const attCall = new RegExp(`->\\s*(?:${d.att})\\s*\\(`, 'i');
  for (const stmt of splitStatements(src)) {
    const text = stmt.text;
    if (attCall.test(text)) continue; // a builder call is a read, not a write
    for (const m of text.matchAll(/(?:^|[\s(])(?:DATA\()?(\w+)\)?\s*=(?![>=])/g)) noteWrite(m[1], text);
    const decl = text.match(/^\s*(?:CONSTANTS|CLASS-DATA|DATA)\s+(\w+)\s+[\s\S]*\bVALUE\b/i);
    if (decl) noteWrite(decl[1], text);
    let m;
    // `me->mv_x = …`, `ls_row-f = …` and `x &&= …`: targets the scan above does not reach
    if ((m = text.match(headWrite))) noteTarget(m[1], text, Boolean(m[2]));
    if ((m = text.match(concatInto))) noteTarget(m[1], text, true);
    if ((m = text.match(replaceIn))) noteTarget(m[1] ?? m[2], text, true);
  }

  /* Does a write carry binding vocabulary? Directly: the vocabulary above,
   * or - in a statement that assembles a string (`CONCATENATE`, `&&=`,
   * `REPLACE`, an operand of `&&`) - a literal holding a brace: the
   * `{path:'` … `'}` around a `_bind( path = abap_true )` result. A lone
   * brace literal assigned whole (`label = \`{/X}\``) is NOT one: that is a
   * value holding a brace, the case this rule exists for. Transitively: a
   * name the statement reads whose own writes carry it - the path a
   * `_bind( )` returned, concatenated into the binding info one statement
   * later. Found live: `CONCATENATE \`{path:'\` lv_path \`'}\` INTO lv_bind`
   * was read as a name nothing writes, and `--fix` moved it onto `t`, which
   * escaped the Tree's `items` binding into text. */
  const LITERALS = /\|(?:[^|\\]|\\.)*\||`(?:[^`]|``)*`|'(?:[^']|'')*'/g;
  const assemblesBinding = ({ text, assembling }) => {
    if (BINDING_VOCAB.test(text)) return true;
    for (const lit of text.matchAll(LITERALS)) {
      if (lit[0][0] === '|' || !/[{}]/.test(lit[0])) continue;
      if (assembling) return true;
      const before = text.slice(0, lit.index).trimEnd();
      const after = text.slice(lit.index + lit[0].length).trimStart();
      if (before.endsWith('&&') || after.startsWith('&&')) return true;
    }
    return false;
  };
  const NOT_A_READ = new Set(['data', 'final', 'value', 'conv', 'cond', 'switch', 'exact', 'ref', 'new', 'corresponding',
    'when', 'then', 'else', 'others', 'and', 'or', 'not', 'is', 'initial', 'bound', 'concatenate', 'lines', 'of',
    'into', 'separated', 'by', 'respecting', 'blanks', 'in', 'character', 'byte', 'mode', 'replace', 'all', 'first',
    'occurrences', 'occurrence', 'regex', 'pcre', 'substring', 'section', 'offset', 'length', 'with', 'ignoring',
    'case', 'table', 'type', 'like', 'string', 'me', 'let', 'for', 'base', 'where', 'index']);
  /* the names a write reads: outside literals (a template's `{ … }` parts
   * are read), neither a target nor a component written in it, no call, no
   * keyword */
  const readsOf = (text) => {
    const bare = text.replace(LITERALS, (lit) => (lit[0] !== '|' ? ' '
      : ` ${[...lit.matchAll(/(?<!\\)\{([^{}]*)\}/g)].map((x) => x[1].replace(LITERALS, ' ')).join(' ')} `));
    const reads = new Set();
    for (const t of bare.matchAll(/(?<![\w>=-])(?:me->)?(?:<\w+>|\w+)(?:(?:-|->)\w+)*(?!\s*(?:=(?!=)|\(|#)|[\w-])/gi)) {
      for (const n of namesOf(t[0])) if (!NOT_A_READ.has(n.toLowerCase())) reads.add(n.toLowerCase());
    }
    return reads;
  };
  const bindingNames = new Map(); // name -> verdict, decided once
  const carriesBinding = (name, seen = new Set()) => {
    const key = name.toLowerCase();
    if (bindingNames.has(key)) return bindingNames.get(key);
    if (seen.has(key)) return false; // a reachability walk: each name once
    const top = seen.size === 0;
    seen.add(key);
    const own = writes.get(key) ?? [];
    const verdict = own.some(assemblesBinding)
      || own.some((w) => [...readsOf(w.text)].some((r) => r !== key && carriesBinding(r, seen)));
    // a `false` reached inside the walk may still depend on a name above it
    if (verdict || top) bindingNames.set(key, verdict);
    return verdict;
  };
  const isBool = (token) => {
    const name = token.replace(/^me->/i, '');
    return /^abap_(true|false|undefined)$/i.test(name) || (/^\w+$/.test(name) && boolVars.has(name.toUpperCase()));
  };
  const LITERAL = /^(?:`(?:[^`]|``)*`|'(?:[^']|'')*')$/;

  /* A CONSTANTS is a literal with a name, never data: its one write is the
   * declaration, and nothing at runtime can put a brace into it. The write
   * map above saw the declaration as an assignment without binding
   * vocabulary and judged `v = c_icon_size` as text on ten lines of
   * abap2UI5's own start app. A structured constant counts by its root. */
  const constants = new Set([...staticAttributes(src)].filter(([, k]) => k === 'CONSTANTS').map(([n]) => n));
  const ownClass = src.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b/i)?.[1].toUpperCase() ?? null;
  const isConstant = (name) => {
    const n = name.replace(/^me->/i, '').toUpperCase();
    if (constants.has(n)) return true;
    const q = n.match(/^([\w/]+)=>(\w+)$/);
    return Boolean(q) && (q[1] === ownClass ? constants.has(q[2]) : q[1] === 'CL_ABAP_CHAR_UTILITIES');
  };
  /* A name DECLARED with a type that holds no brace - a number, a date, a
   * time, a numeric text (`DATA mv_n TYPE i`) - carries data, but no data
   * that UI5 could read as a binding: it renders as digits whatever it
   * holds. Read from the declaration the model resolves at the call (a
   * local, a parameter, an attribute), and for a component of a structure
   * or a loop row (`ls_row-qty`) and a name declared inline
   * (`DATA(n) = lines( t_row )`) from what the class says of it
   * (operand-type.mjs); a name declared nowhere here is unknown, and judged
   * as before. */
  const model = abapModel(src);
  const familyOf = operandTypes(model);
  const BRACELESS_FAMILY = new Set(['i', 'int', 'p', 'f', 'decfloat', 'n', 'd', 't']);
  /* The system fields that are a number, a date or a time - as a type
   * (`DATA n TYPE sy-tabix`) and as the value itself: `|Row { sy-tabix }|`
   * and `|{ sy-datum DATE = ISO }|` were reported, though no brace can come
   * out of either. The character fields (`sy-uname`, `sy-msgv1`, …) stay
   * data. */
  const SY_BRACELESS = String.raw`sy(?:st)?-(?:index|tabix|dbcnt|subrc|fdpos|tfill|tleng|tzone|datum|uzeit|datlo|timlo|linno|colno|pagno|linct|linsz|lilli|lsind|curow|cucol|stepl|loopc)`;
  const BRACELESS_TYPE = new RegExp(`^(?:i|int1|int2|int4|int8|p|f|decfloat16|decfloat34|d|t|n|utclong|timestamp|timestampl|${SY_BRACELESS})$`, 'i');
  const BRACELESS_FIELD = new RegExp(`^${SY_BRACELESS}$`, 'i');
  const INTEGER_CALL = /^(?:lines|strlen|numofchar|xstrlen)\((?:[^()]|\([^()]*\))*\)$/i;
  /* a template's `{ operand FORMAT = … }`: the options decide how the
   * operand is written, never whether it can hold a brace */
  const operandOf = (piece) => piece.match(/^(\S+)\s+[A-Za-z_]+\s*=\s*\S[\s\S]*$/)?.[1] ?? piece;
  const braceless = (token) => {
    const t = operandOf(token.trim()).replace(/^me->/i, '');
    // `{ lines( t_row ) } items`: a function that returns an integer
    if (BRACELESS_FIELD.test(t) || INTEGER_CALL.test(t)) return true;
    if (judgingAt === null) return false;
    if (/^\w+$/.test(t)) {
      const type = (/^me->/i.test(token) ? model.attribute(t) : model.resolve(t, judgingAt))?.type ?? '';
      if (BRACELESS_TYPE.test(type.split(/\s+/)[0])) return true;
    }
    return BRACELESS_FAMILY.has(familyOf(operandOf(token.trim()), judgingAt)?.family);
  };
  /* a value that is PROVABLY a literal: a literal, a constant, a template
   * with nothing interpolated, a parameter every call passes one of those
   * (`render_samples( name = \`Stack\` )` handing `name` on as `text = name`),
   * or a `&&` chain of those */
  const literalOnly = (value, inMethod) => topSplit(value.trim(), '&&').every((p) => {
    const t = p.trim();
    return LITERAL.test(t) || /^\|[^{}|]*\|$/.test(t) || isConstant(t)
      || (/^\w+$/.test(t) && Boolean(inMethod) && paramIsLiteral(inMethod, t));
  });

  /* A method PARAMETER is written by the call sites, not by an assignment,
   * and a helper that renders a row (`render_text( form = form text = \`Hi\`
   * )`) is the corpus's way of writing a literal several times. So an
   * IMPORTING parameter of this class's own method is a literal when every
   * call of that method in the class passes it a literal-only value, or
   * leaves it to its default - and data, as before, when any call passes a
   * name, or when the class never calls the method itself (the caller is
   * elsewhere, and so is the value). Judged per METHOD and parameter: `text`
   * is a parameter of the row helper AND of the text helper, and only the
   * method the `v = text` is written in says which one is meant. */
  const spans = methodSpans(src);
  const methodAt = (at) => {
    let lo = 0;
    for (let hi = spans.length - 1; lo <= hi;) {
      const mid = (lo + hi) >> 1;
      if (at < spans[mid].from) hi = mid - 1;
      else if (at >= spans[mid].to) lo = mid + 1;
      else return spans[mid].name;
    }
    return null;
  };
  const paramsOf = new Map(); // method -> Set of its IMPORTING parameter names, lower-cased
  for (const stmt of splitStatements(src)) {
    const m = stmt.text.match(/^\s*(?:CLASS-)?METHODS:?\s+([\s\S]*)$/i);
    if (!m) continue;
    for (const el of topSplit(m[1], ',')) {
      const name = el.trim().match(/^!?(\w+)/);
      const imp = el.match(/\bIMPORTING\b([\s\S]*?)(?=\b(?:EXPORTING|CHANGING|RETURNING|RAISING|EXCEPTIONS)\b|$)/i);
      if (!name || !imp) continue;
      const params = new Set();
      for (const p of imp[1].matchAll(/(?:^|\s)!?(?:VALUE\(\s*)?(\w+)\s*\)?\s+(?:TYPE|LIKE)\b/gi)) params.add(p[1].toLowerCase());
      paramsOf.set(name[1].toLowerCase(), params);
    }
  }
  /* Every call of one of those methods, read in ONE pass over the class:
   * a regex per method and parameter over every statement made a class of
   * 2,000 row helpers quadratic. */
  const callsOf = new Map(); // method -> [{ body, at }]
  for (const stmt of splitStatements(src)) {
    if (/^\s*(?:CLASS-)?METHODS?\b/i.test(stmt.text)) continue; // the declaration, the body's head
    for (const c of stmt.text.matchAll(/(?:^|[^\w>=-])(?:me->)?(\w+)\s*\(/gi)) {
      const method = c[1].toLowerCase();
      if (!paramsOf.has(method)) continue;
      const { body } = parenRegion(stmt.text, c.index + c[0].length - 1);
      if (!callsOf.has(method)) callsOf.set(method, []);
      callsOf.get(method).push({ body, at: stmt.offset + c.index });
    }
  }
  const literalParams = new Map(); // `method.parameter` -> decided once
  const deciding = new Set(); // a parameter handed to itself (a recursive helper) decides nothing
  const paramIsLiteral = (method, name) => {
    const param = name.toLowerCase();
    const params = paramsOf.get(method);
    if (!params?.has(param)) return false;
    const key = `${method}.${param}`;
    if (literalParams.has(key)) return literalParams.get(key);
    if (deciding.has(key)) return true;
    let calls = 0;
    let literal = true;
    deciding.add(key);
    for (const { body, at } of callsOf.get(method) ?? []) {
      calls++;
      const marks = namedArgMarks(body ?? '');
      const value = marks.length ? marks.find((a) => a.name === param)?.value
        : params.size === 1 ? (body ?? '').trim() : undefined;
      // a name in the argument is read in the CALLER's method
      if (value !== undefined && value !== '' && !literalOnly(value, methodAt(at))) literal = false;
    }
    deciding.delete(key);
    const verdict = calls > 0 && literal;
    literalParams.set(key, verdict);
    return verdict;
  };

  /* a bare name is text when nothing that writes it shows binding vocabulary */
  let judgingIn = null; // the method the attribute call being judged sits in
  let judgingAt = null; // …and where it stands
  const nameIsText = (token) => {
    if (!DATA_NAME.test(token) || isBool(token)) return false;
    const [root] = namesOf(token);
    if (isConstant(root)) return false;
    if (/^\w+$/.test(token) && judgingIn && paramIsLiteral(judgingIn, token)) return false;
    return !namesOf(token).some((name) => carriesBinding(name));
  };
  /* A CONSTANTS whose declared value holds a brace is a binding with a
   * name (`VALUE \`{/NAME}\``): interpolated into a template it makes the
   * template's text a binding, and the `t` fix would escape it - the
   * reconstruction renders exactly that binding, so the rule must not
   * contradict the view it has in hand. Read off the declaration the write
   * map recorded (a structured constant's components sit in the same
   * statement as its root). */
  const constantHoldsBrace = (token) => namesOf(token).some((name) =>
    (writes.get(name.toLowerCase()) ?? []).some(({ text }) =>
      [...text.matchAll(LITERALS)].some((lit) => lit[0][0] !== '|' && /[{}]/.test(lit[0]))));
  const valueIsText = (value) => {
    const v = value.trim();
    if (BINDING_VOCAB.test(v)) return false;
    if (/^\|/.test(v) && /\|$/.test(v)) {
      /* a template: judged by what it interpolates, piece by piece, like a
       * `&&` chain - a literal, a constant or a literal-only parameter is
       * text that needs no escaping, a name is judged by its writes, and
       * anything else (a call, an expression) is data. Judged by its SHAPE
       * alone - "it interpolates, so it carries data" - it reported
       * `|{ gc_label }: 5|` with the constant holding `{/NAME}`, and the fix
       * escaped a working binding. (A `\{` is caught above - the vocabulary
       * test sees the backslash.) */
      let named = 0;
      for (const piece of v.matchAll(/(?<!\\)\{([^{}]*)\}/g)) {
        const t = piece[1].trim();
        if (t === '' || LITERAL.test(t) || /^\|[^{}|]*\|$/.test(t)) continue;
        if (DATA_NAME.test(t) && isConstant(namesOf(t)[0])) {
          if (constantHoldsBrace(t)) return false;
          continue;
        }
        if (/^\w+$/.test(t) && judgingIn && paramIsLiteral(judgingIn, t)) continue;
        // `cl_abap_char_utilities=>newline`, `zcl_me=>c_label`: a constant by its class
        if (isConstant(t)) {
          if (constantHoldsBrace(t.replace(/^[\w/]+=>/, ''))) return false;
          continue;
        }
        if (braceless(t)) continue;
        if (DATA_NAME.test(t)) {
          if (!nameIsText(t)) return false;
        }
        named++;
      }
      return named > 0;
    }
    let m;
    if ((m = v.match(/^CONV\s+string\(\s*([\s\S]+?)\s*\)$/i))) return nameIsText(m[1]);
    const pieces = topSplit(v, '&&').map((p) => p.trim());
    if (pieces.length > 1) {
      // `base && \`file.jpg\``: text when every non-literal piece is a text name
      let named = 0;
      for (const p of pieces) {
        // a literal piece that carries a brace is the chain ASSEMBLING a
        // binding around the name (`{` && comp-name && `}`) - vocabulary
        if (LITERAL.test(p)) { if (/[{}]/.test(p)) return false; continue; }
        if (braceless(p)) continue;
        if (!nameIsText(p)) return false;
        named++;
      }
      return named > 0;
    }
    return !braceless(v) && nameIsText(v);
  };

  /* The control an attribute call lands on, as far as the source text can
   * say: the element literal opened or added most recently before it in the
   * same method - which is the attribute target rule (`IF t_child IS
   * INITIAL` → self, else the last child) for every chain that does not
   * close a level between the two. Read together with the class's own
   * `xmlns` declarations, it names a snapshot control; where it names none,
   * or the snapshot is not there, the value is judged as before. A wrong
   * guess (a handle walked up past an `end( )`) can only make the rule stand
   * down, never report - the silent direction. */
  const xmlns = new Map();
  for (const x of src.matchAll(/\bn\s*=\s*[`']xmlns(?::(\w+))?[`']\s+v\s*=\s*[`']([\w.]+)[`']/gi)) {
    const prefix = x[1] ?? '';
    if (!xmlns.has(prefix)) xmlns.set(prefix, x[2]);
  }
  const elements = data
    ? [...src.matchAll(new RegExp(`(?:\\bMETHOD\\b)|->\\s*(?:${d.open}|${d.leaf})\\s*\\(\\s*(?:n\\s*=\\s*)?[\`'](\\w+)[\`'](?:\\s+ns\\s*=\\s*[\`'](\\w+)[\`'])?`, 'gi'))]
    : [];
  let cursor = 0;
  let found = null; // the last element passed - it stays the target across the attributes that follow it
  const controlBefore = (at) => {
    for (; cursor < elements.length && elements[cursor].index < at; cursor++) {
      found = elements[cursor][1] ? elements[cursor] : null; // a METHOD keyword resets the search
    }
    if (!found) return null;
    const lib = xmlns.get(found[2] ?? '') ?? (found[2] ? null : 'sap.m');
    return lib && data[`${lib}.${found[1]}`] ? `${lib}.${found[1]}` : null;
  };
  const enums = data?.__enums ?? {};
  const cannotShowText = (control, member) => {
    if (!control) return false;
    const type = propertyDecl(data, control, member)?.type;
    return Boolean(type) && (NON_TEXT_TYPE.test(type) || Boolean(enums[type]));
  };

  for (const m of src.matchAll(new RegExp(`->\\s*(${d.att})\\s*\\(`, 'gi'))) {
    const open = m.index + m[0].length - 1;
    const { body } = parenRegion(src, open);
    const marks = namedArgMarks(body);
    const nArg = marks.find((a) => a.name === 'n');
    const vArg = marks.find((a) => a.name === 'v');
    if (!nArg || !vArg) continue;
    const attrLit = nArg.value.match(/^[`'|]([\w:]+)[`'|]$/);
    if (!attrLit) continue;
    /* `id` and `class` are not properties: the XMLTemplateProcessor takes
     * them verbatim (getId( ), addStyleClass( )) and never reads a brace in
     * them as a binding - and the `t` the fix writes would put a backslash
     * into the id or the class token. */
    if (VERBATIM_ATTRIBUTE.test(attrLit[1])) continue;
    judgingIn = methodAt(m.index);
    judgingAt = m.index;
    if (!valueIsText(vArg.value)) continue;
    if (cannotShowText(controlBefore(m.index), attrLit[1])) continue;
    const at = open + 1 + vArg.nameStart;
    report({
      member: attrLit[1], value: vArg.value.slice(0, 40), elided: vArg.value.length > 40,
      fixHint: builderOfVerb(m[1]).textFix, offset: m.index,
      fixes: [{ start: at, end: at + 1, text: d.textParam }],
    });
  }
}

export default defineRule({
  id: 'unescaped-text-in-attribute',
  severity: 'warning',
  category: 'bindings',
  scope: 'app',
  fixable: true,
  message: (f) => `${f.member}: ${f.value}${f.elided ? '…' : ''} carries data, and a brace in it is read as a binding, not shown — ${
        f.fixHint || 'pass it as a( t = … ), which escapes it as literal text'}`,
  check,
});
