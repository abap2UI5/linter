/*
 * editable-control-without-binding - what answers for an input, and what the
 * message tells the user to bind (2026-12, from a samples-controls sweep).
 * See test/review/README.md for the harness.
 *
 * A RadioButton inside a RadioButtonGroup is one option of the group's
 * value: a group bound on selectedIndex or wired on select carries the
 * choice back, and 45 of the 62 grouped buttons in samples-controls were
 * reported regardless (test/fixtures/radiogroup.clas.abap).
 *
 * The message named the family's first property even where the control has
 * none: 18 MultiComboBox hints said "bind selectedKey", and following that
 * advice gave unknown-property (test/fixtures/inputmember.clas.abap).
 */
import fs from 'fs';
import { migrateKey } from '../../lib/baseline.mjs';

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

  section('editable-control-without-binding: the member is a property the control has', () => {
    const all = checkAbapSource(fs.readFileSync(f('inputmember.clas.abap'), 'utf8'), opts).findings;
    const got = all.filter((x) => x.type === RULE);
    const show = got.map((x) => `${x.control}.${x.member}`).join() || 'none';
    assert(got.length === 2, `the two unbound boxes, not the bound one (${show})`);
    const multi = got.find((x) => x.control === 'sap.m.MultiComboBox');
    assert(multi?.member === 'selectedKeys' && /bind selectedKeys/.test(multi.message) && !/selectedKey\b/.test(multi.message), `a MultiComboBox is told to bind selectedKeys (${multi?.message})`);
    assert(got.find((x) => x.control === 'sap.m.ComboBox')?.member === 'selectedKey', 'a ComboBox still on selectedKey');
    assert(!all.some((x) => x.type === 'unknown-property'), 'the advice, followed, is a property the control has');
    assert(migrateKey('a|editable-control-without-binding|sap.m.MultiComboBox|selectedKey|') === 'a|editable-control-without-binding|sap.m.MultiComboBox|selectedKeys|',
      'a baseline key written before is read as the new member');
    assert(migrateKey('a|editable-control-without-binding|sap.m.ComboBox|selectedKey|') === 'a|editable-control-without-binding|sap.m.ComboBox|selectedKey|',
      'a ComboBox key is left alone');
  });
}
