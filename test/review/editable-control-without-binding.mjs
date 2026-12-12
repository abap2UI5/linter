/*
 * editable-control-without-binding - what answers for an input, and what the
 * message tells the user to bind (2026-12, from a samples-controls sweep).
 * See test/review/README.md for the harness.
 *
 * A RadioButton inside a RadioButtonGroup is one option of the group's
 * value: a group bound on selectedIndex or wired on select carries the
 * choice back, and 45 of the 62 grouped buttons in samples-controls were
 * reported regardless (test/fixtures/radiogroup.clas.abap).
 */
import fs from 'fs';

const RULE = 'editable-control-without-binding';

export default async function ({ section, assert, f, checkAbapSource }) {
  const opts = { render: false };

  section('editable-control-without-binding: a RadioButton answers to its RadioButtonGroup', () => {
    const src = fs.readFileSync(f('radiogroup.clas.abap'), 'utf8');
    const got = checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
    const lineOf = (needle) => src.slice(0, src.indexOf(needle)).split('\n').length;
    const lines = got.map((x) => x.line).sort((a, b) => a - b);
    const want = [lineOf('`literal A`') - 1, lineOf('`literal B`') - 1, lineOf('`groupName`') - 1];
    assert(JSON.stringify(lines) === JSON.stringify(want), `the literal group's two buttons and the loose one, nothing in a bound or wired group (${lines} vs ${want})`);
    assert(got.every((x) => x.control === 'sap.m.RadioButton' && x.member === 'selected'), 'judged on selected');
  });
}
