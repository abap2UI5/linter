import { defineRule } from '../rule.mjs';
import { bindingInfoObjects } from '../binding-syntax.mjs';
import { caseMatch, nearMatch } from '../suggest.mjs';

/* What UI5 reads of a binding info, by part. Everything else in the object
 * is carried along and never looked at, without a word in the console (the
 * constraints of two types excepted, which log a warning).
 *
 * The keys of the binding info itself are judged only where the name has a
 * counterpart - a spelling, a habit, a key that belongs one level deeper:
 * a control may read a key of its own from its binding info, so "not in this
 * list" is not "ignored" (rule 5). A sorter, a filter and the constraints of
 * a standard type are read by ONE piece of code each (the constructor of
 * sap.ui.model.Sorter / Filter, the type's validateValue), and there the
 * list is the whole answer. */
const BINDING = ['path', 'model', 'value', 'parts', 'type', 'targetType', 'formatOptions', 'constraints', 'formatter', 'mode',
  'parameters', 'events', 'suspended', 'useRawValues', 'useInternalValues', 'template', 'templateShareable', 'factory',
  'groupHeaderFactory', 'length', 'startIndex', 'sorter', 'filters', 'boundFilters', 'key'];
const SORTER = ['path', 'descending', 'group', 'comparator', 'groupPaths'];
const FILTER = ['path', 'operator', 'value1', 'value2', 'variable', 'condition', 'filters', 'aFilters', 'and', 'bAnd', 'test', 'comparator', 'caseSensitive'];

const RANGE = ['minimum', 'maximum'];
const CONSTRAINTS = {
  String: ['maxLength', 'minLength', 'startsWith', 'startsWithIgnoreCase', 'endsWith', 'endsWithIgnoreCase', 'contains', 'equals', 'search'],
  Integer: RANGE, Float: RANGE, Currency: RANGE, FileSize: RANGE, Unit: [...RANGE, 'decimals'],
  Date: RANGE, DateTime: RANGE, Time: RANGE, DateInterval: RANGE, DateTimeInterval: RANGE, TimeInterval: RANGE,
};

const NUMBER_OPTIONS = ['allowedUnits', 'binaryFilesize', 'currencyCode', 'currencyContext', 'customCurrencies', 'customUnits', 'decimalPadding',
  'decimalSeparator', 'decimals', 'emptyString', 'groupingBaseSize', 'groupingEnabled', 'groupingSeparator', 'groupingSize', 'ignorePrecision',
  'maxFractionDigits', 'maxIntegerDigits', 'minFractionDigits', 'minIntegerDigits', 'minusSign', 'parseAsString', 'pattern', 'percentSign',
  'plusSign', 'precision', 'preserveDecimals', 'roundingMode', 'shortDecimals', 'shortLimit', 'shortRefNumber', 'showMeasure', 'showNumber',
  'showScale', 'source', 'strictGroupingValidation', 'style', 'trailingCurrencyCode', 'unitOptional'];
const DATE_OPTIONS = ['UTC', 'calendarType', 'calendarWeekNumbering', 'firstDayOfWeek', 'format', 'interval', 'intervalDelimiter',
  'minimalDaysInFirstWeek', 'pattern', 'relative', 'relativeRange', 'relativeScale', 'relativeStyle', 'showDate', 'showTime', 'showTimezone',
  'singleIntervalValue', 'source', 'strictParsing', 'style'];
const isDateType = (name) => /^(?:Date|Time)/.test(name);

/* The names people write for an option UI5 calls otherwise, where no edit
 * distance finds it. For the message only. */
const HABITS = {
  binding: { sort: 'sorter', sorting: 'sorter', filtering: 'filters', options: 'formatOptions' },
  sorter: { desc: 'descending', ascending: 'descending', order: 'descending', direction: 'descending', grouping: 'group', groupBy: 'group' },
  filter: { value: 'value1', low: 'value1', high: 'value2', option: 'operator', op: 'operator' },
  constraints: { min: 'minimum', max: 'maximum', pattern: 'search', regex: 'search', length: 'maxLength' },
};

/* Options written one level too high: where each of them is read. */
const DEEPER = {
  ...Object.fromEntries(['descending', 'group'].map((k) => [k, 'sorter'])),
  ...Object.fromEntries(['operator', 'value1', 'value2'].map((k) => [k, 'filters'])),
  ...Object.fromEntries(['maxLength', 'minLength', 'minimum', 'maximum'].map((k) => [k, 'constraints'])),
  ...Object.fromEntries(['decimals', 'minFractionDigits', 'maxFractionDigits', 'groupingEnabled', 'showMeasure', 'pattern', 'style', 'source'].map((k) => [k, 'formatOptions'])),
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v) => (Array.isArray(v) ? v : [v]).filter(isObject);

/* the option `key` was most likely meant to be: a fix where only the letter
 * case differs, a name for the message otherwise */
function meant(key, known, habits = {}) {
  const spelt = caseMatch(key, known);
  if (spelt) return { written: key, suggestion: spelt };
  const habit = Object.hasOwn(habits, key) && known.includes(habits[key]) ? habits[key] : null;
  const near = habit ?? nearMatch(key, known);
  return near ? { near } : null;
}

function checkInfo(info, { requireMap, say }) {
  for (const key of Object.keys(info)) {
    if (BINDING.includes(key)) continue;
    const deeper = Object.hasOwn(DEEPER, key) ? DEEPER[key] : null;
    const hint = deeper ? { deeper } : meant(key, BINDING, HABITS.binding);
    if (hint) say(key, { part: 'binding info', ...hint });
  }

  for (const s of objects(info.sorter)) {
    for (const key of Object.keys(s)) {
      // `ascending: true` (as `or: true` below) changes nothing either, but it says what UI5 does anyway
      if (!SORTER.includes(key) && !(key === 'ascending' && s.ascending === true)) say(key, { part: 'sorter', allowed: SORTER, ...meant(key, SORTER, HABITS.sorter) });
    }
  }

  const filters = (list, depth = 0) => {
    for (const x of objects(list)) {
      for (const key of Object.keys(x)) {
        if (FILTER.includes(key) || (key === 'or' && x.or === true)) continue;
        say(key, { part: 'filter', allowed: FILTER.filter((k) => !/^[ab][A-Z]/.test(k)), ...meant(key, FILTER, HABITS.filter) });
      }
      if (depth < 5 && x.filters) filters(x.filters, depth + 1);
      if (depth < 5 && x.condition) filters(x.condition, depth + 1);
    }
  };
  filters(info.filters);

  const { type, constraints, formatOptions } = info;
  if (type === undefined) {
    for (const key of ['formatOptions', 'constraints']) {
      if (isObject(info[key]) && Object.keys(info[key]).length) say(key, { part: 'binding info', noType: true });
    }
  } else if (typeof type === 'string') {
    // the alias of a core:require stands for its module
    const module = String(requireMap[type] || type).replace(/\//g, '.');
    const name = /^sap\.ui\.model\.type\.(\w+)$/.exec(module)?.[1];
    const known = Object.hasOwn(CONSTRAINTS, name) ? CONSTRAINTS[name] : null;
    if (known && isObject(constraints)) {
      for (const key of Object.keys(constraints)) {
        if (!known.includes(key)) say(key, { part: 'constraints', typeName: name, allowed: known, ...meant(key, known, HABITS.constraints) });
      }
    }
    if (known && isObject(formatOptions)) {
      const options = name === 'String' ? [] : isDateType(name) ? DATE_OPTIONS : NUMBER_OPTIONS;
      const judge = (o) => {
        for (const key of Object.keys(o)) {
          if (options.includes(key)) continue;
          // a format option the lists do not have may be a newer one: only a name with a counterpart
          const hint = known.includes(key) ? { deeper: 'constraints' } : meant(key, options);
          if (hint) say(key, { part: 'formatOptions', typeName: name, ...hint });
        }
        if (isObject(o.source)) judge(o.source);
      };
      judge(formatOptions);
    }
  }

  // a part may be a plain path
  for (const p of Array.isArray(info.parts) ? objects(info.parts) : []) checkInfo(p, { requireMap, say });
}

function check({ attr, full, guessed = false, member, offset, requireMap = {}, value, report }) {
  // a value read in part may have lost the `type` itself (rule 5)
  if (guessed || (member.set !== 'properties' && member.set !== 'aggregations')) return;
  for (const info of bindingInfoObjects(value)) {
    checkInfo(info, { requireMap, say: (key, more) => report({ control: full, member: attr, value: key, ...more, offset }) });
  }
}

const place = (f) => (f.typeName ? `the ${f.part} of sap.ui.model.type.${f.typeName}`
  : f.part === 'binding info' ? 'the binding info' : `a ${f.part}`);

export default defineRule({
  id: 'ignored-binding-option',
  severity: 'warning',
  category: 'bindings',
  scope: 'node',
  fixable: true,
  message: (f) => {
    const where = `${f.control} ${f.member}`;
    if (f.noType) {
      return `${where}: ${f.value} without a type — UI5 hands them to the type of the binding, and this one names none, so ${f.value === 'constraints' ? 'no input is checked' : 'the value is shown unformatted'}; add type: 'sap.ui.model.type.…'`;
    }
    const tail = f.suggestion ? ` — did you mean ${f.suggestion}?`
      : f.near ? (f.value === 'ascending' ? ' — write descending: true' : ` — UI5 calls it ${f.near}`)
        : f.deeper ? ` — it is read inside ${f.deeper}: { … }`
          : f.allowed ? ` (it reads ${[].concat(f.allowed).join(', ')})` : '';
    return `${where}: '${f.value}' is no option UI5 reads in ${place(f)}, so it has no effect${f.part === 'constraints' ? ' and the input is not checked against it' : ''}${tail}`;
  },
  check,
});
