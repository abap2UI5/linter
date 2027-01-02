/*
 * value-formats - the literals UI5 THROWS on although no enum, number or CSS
 * type is involved and the property's TYPE does not say so: a string property
 * whose setter checks the format (sap.m.Column.minScreenWidth), a comma list
 * of enum keys (`sticky`), and an `object` property (`dateValue`). The types
 * with a grammar of their own (a Grid's `span`) are lib/value-grammars.mjs,
 * the CSS ones invalid-css-value.
 *
 * INTERNAL: not in the package's exports map. Found by setting every property
 * of every control to a handful of literals in the render gate's runtime and
 * comparing with what the property gate said.
 *
 * Every one of them takes the whole view down rather than one property: the
 * XML parser only LOGS a value its type refuses, and the constructor then
 * hands it to the setter, whose validateProperty( ) throws.
 */
import { caseMatch } from './suggest.mjs';
import { chain, isDateValueControl } from './ui5-meta.mjs';

/* Properties declared plain `string` whose setter checks the format and
 * throws - per declaring control, read in its source (1.71.81 and pinned). */
const SCREEN_SIZES = ['Phone', 'Tablet', 'Desktop', 'XXSmall', 'XSmall', 'Small', 'Medium', 'Large', 'XLarge', 'XXLarge'];
const SETTER_FORMATS = new Map([
  ['sap.m.Column#minScreenWidth', {
    test: (v) => v === '' || SCREEN_SIZES.some((s) => s.toLowerCase() === v.toLowerCase()) || /^\d+(\.\d+)?(px|em|rem)$/i.test(v),
    memberType: 'size in px, em or rem, or sap.m.ScreenSize',
    expected: `a number with px, em or rem ("600px", "40em"), or one of ${SCREEN_SIZES.join(', ')}`,
    repair: (v) => v.trim().replace(/(\d)\s+(?=[a-z])/i, '$1'),
  }],
]);

/* Array properties whose items are enum keys. An attribute is split at the
 * COMMA and nothing is trimmed, so the item after `, ` starts with a blank
 * and is no key. The snapshot carries no type for an array property, so the
 * two that views write are named. */
const ENUM_LISTS = new Map([
  ['sap.m.ListBase#sticky', 'sap.m.Sticky'],
  ['sap.m.Table#hiddenInPopin', 'sap.ui.core.Priority'],
]);

const declared = (map, data, control, attr) => {
  for (const [name] of chain(data, control)) {
    const hit = map.get(`${name}#${attr}`);
    if (hit) return hit;
  }
  return null;
};

/* What DataType "object" does with an attribute: JSON.parse( ), and the
 * result has to be an object. An empty text is null. */
const objectLiteral = (v) => {
  if (v === '') return true;
  try { return typeof JSON.parse(v) === 'object'; } catch { return false; }
};
const DATE_OBJECT = /date|^(?:from|to)$/i;
/* A picker's own date travels better as text: `value` is two-way, a formatter
 * on `dateValue` is not (one-way-binding-on-input). Every other date - a
 * limit, a calendar's start - has no text twin and needs the formatter. */
const dateAdvice = (data, control, attr) => (attr === 'dateValue' && isDateValueControl(data, control)
  ? 'bind value with a valueFormat ("yyyyMMdd") instead'
  : 'bind the property through a formatter such as DateAbapDateToDateObject, or leave it out');

/** The format a literal of this property has to have - `{ test, memberType,
 *  expected, repair? }` - or null where nothing here knows one. */
export function valueFormatOf(data, control, attr, decl) {
  const setter = declared(SETTER_FORMATS, data, control, attr);
  if (setter) return setter;

  const enumType = declared(ENUM_LISTS, data, control, attr);
  const keys = enumType ? data.__enums?.[enumType] : null;
  if (keys) {
    return {
      memberType: `${enumType}[]`,
      test: (v) => v.split(',').every((k) => keys.includes(k)),
      expected: `${keys.join(', ')}; several are separated by a comma WITHOUT a blank ("${keys[0]},${keys[1]}")`,
      repair: (v) => v.split(/[\s,;]+/).filter(Boolean).map((k) => (keys.includes(k) ? k : caseMatch(k, keys) ?? k)).join(','),
    };
  }

  const type = decl?.type;
  if (type === 'object') {
    return {
      memberType: type,
      test: objectLiteral,
      expected: DATE_OBJECT.test(attr)
        ? `a JavaScript Date, which no attribute text can spell: ${dateAdvice(data, control, attr)}`
        : 'JSON that is an object or an array',
    };
  }
  return null;
}
