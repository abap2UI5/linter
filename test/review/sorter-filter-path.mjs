/*
 * A sorter or filter on a field the rows do not have (2027-01).
 * `sorter: { path: 'Name' }` over rows whose field is NAME is what a port
 * leaves behind when it copies the original's binding info. Neither gate
 * said a word: unknown-binding-path reads the binding's own path and the
 * template's fields, never what is nested in the same binding info.
 *
 * What UI5 1.154 does with it, run in the render harness on three rows: the
 * list stays in model order, `group: true` brings no group header, and a
 * filter lets no row through - EQ, NE and NotContains alike, since
 * FilterProcessor never tests a value that is undefined. Nothing is logged.
 *
 * samples-controls: apps 106 and 107 sort on `Name`, the rows have TYPE only.
 *
 * Fixture: test/fixtures/sorterpath.clas.abap. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';
import { bindingInfoObject } from '../../lib/binding-syntax.mjs';

const RULE = 'unknown-sorter-or-filter-path';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('sorterpath.clas.abap'), 'utf8');
  const of = (text) => checkAbapSource(text, { render: false }).findings.filter((x) => x.type === RULE);
  const got = of(src);
  const show = (list = got) => list.map((x) => `${x.line}:${x.part}:${x.value}`).join(' | ') || 'none';
  const by = (value) => got.find((x) => x.value === value);

  section('unknown-sorter-or-filter-path: a sorter, a list of them, a filter, a nested filter', () => {
    const name = by('Name');
    assert(name?.part === 'sorter' && name.suggestion === 'NAME' && name.severity === 'warning' && name.context === '/MT_ROWS'
      && name.control === 'sap.m.List' && name.member === 'items', `a sorter in the original's camelCase (${show()})`);
    assert(/the sorter reads \{Name\}, and the rows of \{\/MT_ROWS\} have no such field — nothing is sorted or grouped; no error, no log — did you mean NAME\?/.test(name?.message ?? ''), `the message (${name?.message})`);
    assert(by('CITY')?.part === 'sorter' && !by('REGION'), `the second of two sorters, not the first (${show()})`);
    const status = by('STATUS');
    assert(status?.part === 'filter' && /this filter lets no row through, whatever its operator/.test(status.message), `a filter (${status?.message})`);
    assert(by('KIND')?.part === 'filter' && !by('ID'), `a filter inside a multi-filter (${show()})`);
  });

  section('unknown-sorter-or-filter-path: what is not judged', () => {
    assert(got.length === 4, `fields the row has, and a row of a DDIC type, are not reported (${show()})`);
    const first = "sorter: \\{ path: 'Name' \\}";
    assert(src.includes(first), 'premise: the fixture has the sorter the variants replace');
    const variant = (text) => of(src.replace(first, text)).filter((x) => x.line === by('Name').line);
    for (const [text, why] of [
      ["sorter: \\{ path: '/ABSOLUTE' \\}", 'an absolute path'],
      ["sorter: \\{ path: 'other>Name' \\}", 'a named model'],
      ["sorter: \\{ path: '{ get_field( ) }' \\}", 'a path the reconstructor could not read'],
      ["parameters: \\{ path: 'Name' \\}", 'a `path` that belongs to neither'],
    ]) assert(variant(text).length === 0, `${why} is not reported (${show(variant(text))})`);
  });

  section('bindingInfoObject: the binding info as a value', () => {
    const eq = (value, want) => assert(JSON.stringify(bindingInfoObject(value)) === JSON.stringify(want), `${value} -> ${JSON.stringify(bindingInfoObject(value))}`);
    eq("{path: '/T', sorter: [{path: 'A', descending: true}, {\"path\": \"B\"}], length: -1.5, x: null, y: false, z: {}, l: []}",
      { path: '/T', sorter: [{ path: 'A', descending: true }, { path: 'B' }], length: -1.5, x: null, y: false, z: {}, l: [] });
    eq("{ path : 'it\\'s' }", { path: "it\\'s" });
    for (const value of ['{/T}', '{NAME}', '{= ${/A} }', "a {path: '/T'}", "{path: '/T'} b", "{path: '/T', sorter: }", "{path: '/T'", 'text']) eq(value, null);
  });
}
