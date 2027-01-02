import { defineRule } from '../rule.mjs';
import { caseMatch, nearMatch } from '../suggest.mjs';
import { grammarProblem } from '../value-grammars.mjs';

const isNumericType = (t) => t === 'int' || t === 'float';
/* DataType's `int`/`float` parseValue: "" is NaN (valid for both), anything
 * else goes through Number( ) - an int has to come out an integer, a float a
 * number. */
const numericValueValid = (type, text) => {
  if (text === '') return true;
  const n = Number(text);
  return type === 'int' ? Number.isInteger(n) : !Number.isNaN(n);
};

/* The keys a view may write for one runtime VALUE: the one enumKeys names
 * and every other key enumAliases gives it - a value can have several. */
const keysOf = (type, value, enumKeys, enumAliases) => {
  const out = [];
  const named = enumKeys[type]?.[value];
  if (named) out.push(named);
  for (const [key, a] of Object.entries(enumAliases?.[type] ?? {})) {
    if (a.value === value && key !== value && !out.includes(key)) out.push(key);
  }
  return out;
};

/* Four shapes, by what the walk's checkValue( ) hands it: a closed set
 * (`allowed`: an enum's view spellings, `enumKeys` with them, or the two
 * booleans), a numeric type, a type with a grammar of its own
 * (`GridSpan`, lib/value-grammars.mjs), and a `format` of this one property
 * (`sticky`, lib/value-formats.mjs). Returns whether a closed-set value was
 * refused - an accepted one is judged for its release next. */
function check({ allowed, attr, control, current = null, data, enumAliases = null, enumKeys, format = null, guessed, offset, throws = false, type, value, report }) {
  if (format) {
    if (format.test(value)) return false;
    // a repair counts only when UI5 takes it
    const repaired = format.repair?.(value);
    const suggestion = repaired && repaired !== value && format.test(repaired) ? repaired : null;
    report({
      control, member: attr, value, memberType: format.memberType, offset, expected: format.expected,
      ...(suggestion ? { written: value, suggestion } : {}),
    });
    return true;
  }
  if (allowed) {
    const written = value;
    if (allowed.includes(written)) return false;
    /* What a finding may name: the spellings not deprecated at the target
     * (`current`, from the walk) - a suggestion of a key the same run reports
     * deprecated leaves no clean spelling at all. */
    const shown = current ?? allowed;
    /* The one wrong spelling this gate can name outright: the RUNTIME
     * value of an enum whose key differs from it. It is not a typo and
     * caseMatch would never find it (`One Month` vs `OneMonth` differ by a
     * space, `sapIllus-NoData` vs `NoData` by a prefix) - it is the
     * spelling the API reference prints, written into the one place that
     * does not take it. Carried on the finding so the message can say so,
     * and as written/suggestion so --fix can repair it. */
    const keys = enumKeys ? keysOf(type, written, enumKeys, enumAliases) : [];
    const key = keys.find((k) => shown.includes(k)) ?? keys.find((k) => allowed.includes(k));
    const suggestion = key || caseMatch(written, shown) || caseMatch(written, allowed);
    // the nearest allowed value, for the message only (`Emphasized` for
    // `Emphasised`) - the booleans are no set worth a guess
    const near = suggestion || shown.length <= 2 ? null : nearMatch(written, shown);
    report({
      control, member: attr, value: written, allowed: shown, memberType: type, offset,
      ...(key ? { enumValueForm: true } : {}),
      // a key of the value that comes later than the target: say from when
      ...(key && enumAliases?.[type]?.[written]?.since ? { keySince: enumAliases[type][written].since } : {}),
      ...(suggestion ? { written, suggestion } : {}),
      ...(near ? { near } : {}),
      // a setter that validates against several enums throws on it
      ...(throws ? { throws: true } : {}),
    });
    return true;
  }
  /* What DataType's parseValue/isValid accept, nothing narrower: `Number( )`
   * of the text (`.5`, `5.`, `1e3`, ` 10 ` are numbers), an int only when
   * that is an integer, and the empty string - NaN, which both types take.
   * `^[+-]?\d+(\.\d+)?$` reported those as invalid, and a value the
   * reconstruction GUESSED (a LOOP variable, which comes out empty) too. */
  if (isNumericType(type) && !guessed && !numericValueValid(type, value)) {
    report({ control, member: attr, value, memberType: type, offset });
  }
  const problem = guessed ? null : grammarProblem(data, type, value);
  if (problem) {
    const { expected, suggestion } = problem;
    report({ control, member: attr, value, memberType: type, expected, offset, ...(suggestion ? { written: value, suggestion } : {}) });
  }
  return false;
}

export default defineRule({
  id: 'invalid-property-value',
  severity: 'error',
  category: 'metadata',
  scope: 'node',
  fixable: true,
  message: (f) => {
    /* The enum-VALUE form gets its own sentence: "not a valid value" is
     * exactly what its author will dispute, because the API reference
     * prints that string. What is wrong is not the value but the PLACE -
     * an XML attribute is parsed key -> value before it is validated. */
    if (f.enumValueForm) {
      return `${f.control} ${f.member}="${f.value}" is the enum VALUE, and an XML view attribute is `
        + `parsed with parseValue( ) — which maps KEY → value — before it is validated: "${f.value}" `
        + `parses to undefined, so UI5 logs an error and the property keeps its default. `
        + `Write the key: ${f.suggestion}${f.allowed ? ` (allowed: ${[].concat(f.allowed).join(', ')})` : ''}`
        + (f.keySince ? `; "${f.value}" is a key only from UI5 ${f.keySince} on` : '');
    }
    /* a type with a grammar (Grid span): the name of the type says nothing
     * to the one who wrote the value, so the message spells the grammar */
    if (f.expected) {
      return `${f.control} ${f.member}="${f.value}" is no ${f.memberType} — UI5 throws on it and the view fails to load; write ${f.expected}`
        + (f.suggestion ? ` — did you mean ${f.suggestion}?` : '');
    }
    /* a setter's enum union: named by its enums rather than listed (25
     * values for ObjectStatus.state), and what happens said */
    if (f.throws) {
      return `${f.control} ${f.member}="${f.value}" is not a valid value (${f.near ? `closest: ${f.near}; ` : ''}expected a value of ${f.memberType})`
        + (f.suggestion ? ` — did you mean ${f.suggestion}?` : '') + ' — the setter throws on any other, so the view fails to load';
    }
    return `${f.control} ${f.member}="${f.value}" is not a valid value (${f.near ? `closest: ${f.near}; ` : ''}${
      f.allowed ? `allowed: ${[].concat(f.allowed).join(', ')}` : `expected ${f.memberType}`})` + (f.suggestion ? ` — did you mean ${f.suggestion}?` : '');
  },
  check,
});
