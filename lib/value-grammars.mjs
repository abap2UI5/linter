/*
 * value-grammars - the string and int DataTypes of UI5 that accept a small
 * language of their own rather than a closed set: the span of a Grid cell,
 * the line of a CSS grid, the shrink ratio of a page title. UI5 checks each
 * with the type's isValid( ), and a value it refuses makes the control's
 * setter throw while the view is created - exactly as for the CSS types of
 * invalid-css-value, which keep their own rule.
 *
 * The string types' regexes are the snapshot's (`typePatterns`); what is kept
 * here is what the regex cannot say: the sentence for the message. Left out
 * on purpose: sap.ui.core.URI, whose regex accepts any text, and
 * sap.ui.core.ID, which invalid-id judges, and sap.m.SelectColumnRatio: a
 * Select comes up with its default ratio, the view loads (1.154).
 */
import { typePattern } from './ui5-meta.mjs';

const SIZES = (from, to) => `the letters XL, L, M and S in this order, each followed by ${from} to ${to}, one blank between them (L4 M6 S12); a size may be left out`;

const WANTED = new Map([
  ['sap.ui.layout.GridSpan', SIZES(1, 12)],
  ['sap.ui.layout.GridIndent', SIZES(0, 11)],
  ['sap.ui.layout.BoxesPerRowConfig', SIZES(1, 12)],
  ['sap.ui.layout.cssgrid.CSSGridLine', 'a line number or `span 2`, optionally with a second one behind ` / ` - the blanks belong to it (1 / 3, 2 / span 2)'],
  ['sap.ui.layout.form.GridElementCells', 'auto, full or a number from 1 to 16'],
  ['sap.f.DynamicPageTitleShrinkRatio', 'three numbers with colons between them (1:1.6:1.6)'],
  ['sap.uxap.BlockBaseColumnLayout', 'auto or a number from 1 to 4'],
  ['sap.ui.core.Dock', 'a horizontal and a vertical position (begin top, center bottom)'],
  ['sap.ui.core.Collision', 'one or two of flip, fit, flipfit, none'],
]);

/* The int types with a range. Their isValid( ) is a comparison, not a regex,
 * so the snapshot has nothing to harvest; `-1` is ColumnCells' own "as large
 * as possible". The ranges are those of the pinned release and only ever
 * grew (1.71: XL 4, L 3, M 2), so what they refuse is refused everywhere. */
const RANGES = new Map([
  ['sap.ui.layout.form.ColumnsXL', [1, 6]],
  ['sap.ui.layout.form.ColumnsL', [1, 4]],
  ['sap.ui.layout.form.ColumnsM', [1, 3]],
  ['sap.ui.layout.form.ColumnCells', [1, 12, -1]],
  ['sap.ui.layout.form.EmptyCells', [0, 11]],
]);

/* `S12 M6 L4`, `L4, M6, S12`, `l4  m6`: the same sizes, in the one order and
 * with the one separator the type takes. Null where anything else is in the
 * value or a size stands twice - then there is no telling what was meant. */
function sizesInOrder(value) {
  const found = new Map();
  const rest = value.replace(/(xl|l|m|s)\s*(\d+)/gi, (_, size, n) => {
    const key = size.toUpperCase();
    found.set(key, found.has(key) ? NaN : Number(n));
    return ' ';
  });
  if (!/^[\s,;/|]*$/.test(rest) || [...found.values()].some(Number.isNaN)) return null;
  return ['XL', 'L', 'M', 'S'].filter((s) => found.has(s)).map((s) => s + found.get(s)).join(' ');
}

/* The repairs that change how a value is written and not what it says, tried
 * in order; the first the type accepts is the suggestion. */
function repair(value, re) {
  const v = value.trim().replace(/\s+/g, ' ');
  const candidates = [v, sizesInOrder(v), v.replace(/ ?\/ ?/g, ' / '), v.replace(/ ?[:/] ?/g, ':'), v.toLowerCase()];
  return candidates.find((c) => c && c !== value && re.test(c)) ?? null;
}

/** Why a literal is refused by a type with a grammar of its own -
 *  `{ expected, suggestion }` - or null: accepted, or no such type. */
export function grammarProblem(data, type, value) {
  const range = RANGES.get(type);
  if (range) {
    const [from, to, extra] = range;
    const n = Number(value);
    // no integer at all (`1.5`): parseValue( ) makes that undefined and the default stays - nothing throws
    if (value === '' || !Number.isInteger(n) || n === extra || (n >= from && n <= to)) return null;
    return { expected: `a whole number from ${from} to ${to}`, suggestion: null };
  }
  const expected = WANTED.get(type);
  const re = expected && typePattern(data, type);
  if (!re || re.test(value)) return null;
  return { expected, suggestion: repair(value, re) };
}
