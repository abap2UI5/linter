/*
 * What a binding info says and UI5 does not read (2027-01).
 * A binding info is a plain object, and UI5 takes the keys it knows: `desc`
 * in a sorter, `max` in the constraints of a type, `formatOptions` without a
 * type change nothing and say nothing. A filter operator it does not know is
 * the one that is logged - and then the filter lets every row through.
 *
 * Asked of UI5 1.154 itself, in the render page: a List on three rows, an
 * Input whose value is set as an edit sets it, a Text.
 *   operator `CP`, `eq`, `Equals`, `=` or none    all three rows
 *   `value` for `value1`                          no row
 *   `desc: true`, `ascending: false`              sorted ascending
 *   `sorters`, `filter`, `group` beside sorter    as if they were not there
 *   `maxlength: 3`, `max: 3`, no `type`           the value is accepted
 *   `decimal: 3`, `stile: 'long'`, no `type`      the default format
 *
 * samples-controls: apps 507 and 613 write `ascending: false`, twice each.
 *
 * Fixture: test/fixtures/bindingoptions.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'node:fs';
import path from 'node:path';
import { bindingInfoObjects } from '../../lib/binding-syntax.mjs';
import { libRoots } from '../../lib/render.mjs';
import { applyFixes } from '../../lib/fix.mjs';

const OPERATOR = 'unknown-filter-operator';
const OPTION = 'ignored-binding-option';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const src = fs.readFileSync(f('bindingoptions.clas.abap'), 'utf8');
  const all = (text) => checkAbapSource(text, { render: false }).findings;
  const got = all(src).filter((x) => x.type === OPERATOR || x.type === OPTION);
  const show = (list = got) => list.map((x) => `${x.line}:${x.value}:${x.suggestion ?? x.near ?? x.deeper ?? ''}`).join(' | ') || 'none';
  const xml = (body, type) => checkXmlSource(`<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc" xmlns:core="sap.ui.core">\n${body}\n</mvc:View>\n`, { render: false, file: 'x.view.xml' })
    .findings.filter((x) => x.type === type);
  const list = (info, type) => xml(`<List items="{path: '/T', ${info}}"><StandardListItem title="{N}"/></List>`, type);
  const input = (info, type = OPTION) => xml(`<Input value="{path: '/A', ${info}}"/>`, type);

  section('unknown-filter-operator: an ABAP operator, a lower-case one, none', () => {
    const ops = got.filter((x) => x.type === OPERATOR);
    assert(ops.map((x) => x.value).join() === 'CP,eq,REGION', `three filters (${show(ops)})`);
    assert(ops[0]?.near === 'Contains' && !ops[0].fixes && /the filter on \{NAME\} has the operator 'CP', .* lets every row through — use 'Contains'$/.test(ops[0].message), `CP is named, not fixed (${ops[0]?.message})`);
    assert(ops[1]?.suggestion === "'EQ'" && ops[1].fixes?.length === 1, `eq is fixed (${show(ops)})`);
    assert(ops[2]?.missing === true && /names no operator/.test(ops[2].message), `no operator (${ops[2]?.message})`);
  });

  section('unknown-filter-operator: what is not judged', () => {
    for (const info of ["filters: {path: 'N', test: '.t'}", "filters: {path: 'N', operator: 'BT', value1: 1, value2: 2}", 'filters: []', "filters: {path: 'N', option: 'EQ', value1: 1}"]) {
      assert(list(info, OPERATOR).length === 0, `${info} (${show(list(info, OPERATOR))})`);
    }
    const root = libRoots().map((r) => path.join(r, 'sap/ui/model/FilterOperator.js')).find((p) => fs.existsSync(p));
    const names = root ? [...fs.readFileSync(root, 'utf8').matchAll(/^\s+(\w+): "\1"/gm)].map((m) => m[1]) : ['EQ'];
    assert(!root || names.length >= 18, `premise: the operators are read from the UI5 source (${names})`);
    const unknown = names.filter((n) => list(`filters: {path: 'N', operator: '${n}', value1: 1}`, OPERATOR).length);
    assert(unknown.length === 0, `every operator of the installed UI5 (${unknown.join() || 'all'})`);
  });

  section('ignored-binding-option: each part of a binding info', () => {
    const opts = got.filter((x) => x.type === OPTION);
    assert(show(opts).replace(/\d+:/g, '') === 'desc:descending | value:value1 | sorters:sorter | group:sorter | maxlength:maxLength | max:maximum | stile:style | formatOptions:', `eight options (${show(opts)})`);
    const by = (v) => opts.find((x) => x.value === v);
    assert(by('maxlength').suggestion === 'maxLength' && by('maxlength').fixes?.length === 1 && opts.filter((x) => x.fixes).length === 1, 'a difference in case is fixed, a guess is not');
    assert(by('group').deeper === 'sorter' && /it is read inside sorter: \{ … \}$/.test(by('group').message), `one level too high (${by('group').message})`);
    assert(by('formatOptions').noType && /names none, so the value is shown unformatted/.test(by('formatOptions').message), `no type (${by('formatOptions').message})`);
  });

  section('ignored-binding-option: what is not judged', () => {
    for (const info of ["growingInfo: {a: 1}", "sorter: {path: 'N', ascending: true}", "filters: {filters: [{path: 'N', operator: 'EQ', value1: 1}], or: true}", "key: 'N', length: 10, startIndex: 0", "parameters: {desc: true}"]) {
      assert(list(info, OPTION).length === 0, `${info} (${show(list(info, OPTION))})`);
    }
    for (const info of ["type: 'my.Type', constraints: {max: 1}, formatOptions: {stile: 'x'}", "type: 'sap.ui.model.odata.type.Decimal', constraints: {scale: 2, max: 1}",
      "type: 'sap.ui.model.type.Float', formatOptions: {someNewOption: 1}", 'formatOptions: {}', "type: 'sap.ui.model.type.Unit', constraints: {decimals: 2}"]) {
      assert(input(info).length === 0, `${info} (${show(input(info))})`);
    }
    assert(list("sorter: {path: 'N', ascending: false}", OPTION)[0]?.message.endsWith('write descending: true'), 'ascending: false is');
    assert(input("type: 'sap.ui.model.type.Float', formatOptions: {maximum: 40}")[0]?.deeper === 'constraints', 'a constraint among the format options is');
    const alias = xml("<Input core:require=\"{S: 'sap/ui/model/type/String'}\" value=\"{path: '/A', type: 'S', constraints: {max: 3}}\"/>", OPTION);
    assert(alias.length === 1 && alias[0].allowed.includes('maxLength'), `a type behind a core:require alias is (${show(alias)})`);
    assert(input("type: 'sap.ui.model.type.String', constraints: {maxLength: 3}, parts: [{path: '/B', constraints: {maxLength: 3}}]").length === 1, 'an entry of parts is');
  });

  section('binding options: --fix leaves nothing to fix', () => {
    const fixable = got.filter((x) => x.fixes);
    const { output } = applyFixes(src, fixable);
    assert(output.includes("operator: 'EQ', value1: 'A' \\}, \\{ path: 'REGION'") && output.includes('constraints: \\{ maxLength: 10 \\} \\}|') && !output.includes('maxlength'), 'both are written');
    assert(!all(output).some((x) => (x.type === OPERATOR || x.type === OPTION) && x.fixes), 'and not found again');
  });

  section('bindingInfoObjects: every binding info in a value', () => {
    const eq = (value, want) => assert(JSON.stringify(bindingInfoObjects(value)) === JSON.stringify(want), `${value} -> ${JSON.stringify(bindingInfoObjects(value))}`);
    eq("{path: '/A'}", [{ path: '/A' }]);
    eq("EUR {path: '/A', type: 'X'} of {/B} \\{x: 1\\} {path: '/C'}", [{ path: '/A', type: 'X' }, { path: '/C' }]);
    eq("{= ${path: '/A', type: 'X'} > 0 ? ${/B} : '{path: 1}' } {path: '/D'}", [{ path: '/A', type: 'X' }, { path: '/D' }]);
    for (const value of ['{/T}', '{= ${/A} }', "{path: '/T', sorter: }", 'path: 1', "{path: '/T'"]) eq(value, []);
  });
}
