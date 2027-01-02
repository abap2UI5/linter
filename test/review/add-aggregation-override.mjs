/*
 * An addAggregation( ) override that only passes the call on (2027-01).
 * The harvest flagged EVERY class that writes `prototype.addAggregation =
 * function` as widening its aggregations, and invalid-aggregation-child does
 * not judge such an owner. Sixteen classes of OpenUI5 1.154 write one; ten of
 * them do their bookkeeping and hand the call on to the class they inherit
 * from, where validateAggregation( ) throws as always - sap.m.Select,
 * sap.ui.table.Table (and TreeTable, AnalyticalTable), sap.m.Popover,
 * TabContainer, TabStrip, ViewSettingsDialog, ViewSettingsFilterItem,
 * UploadSet, XMLComposite, WebComponent. So a sap.m.Column in a
 * sap.ui.table.Table - the classic mix of the two tables - and a
 * StandardListItem in a Select were reported by the render gate alone.
 *
 * The flag is now kept for an override that decides something (a forward to
 * an inner control, a branch on what the object is, a body that never calls
 * up): HeaderContainer, SplitContainer, both SemanticControls, ShareMenu and
 * ObjectPageSubSection.
 *
 * Held against the runtime: for the 18 classes that lost the flag (subclasses
 * included), each class-typed aggregation was given a child of the wrong
 * class - 142 views. UI5 1.154 refuses 110 of them with the very "is not
 * valid for aggregation" the rule predicts; 31 fail to load for another
 * reason first (a class that cannot be instantiated in a view, a table's
 * managed `rows`), and one is accepted - a Button in TabContainer
 * `customData`, which that class forwards to its TabStrip. No view is
 * reported that loads and works. samples-controls, 131 classes of which use
 * one of these controls: findings unchanged.
 *
 * Fixtures: test/fixtures/metadata/add-aggregation.js,
 * test/fixtures/wrongchildtype.view.xml. See test/review/README.md for the
 * harness.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const RULE = 'invalid-aggregation-child';

export default async function ({ section, assert, f, FIX, checkXmlSource }) {
  const ROOT = path.join(FIX, '..', '..');
  const snapshot = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'properties.json'), 'utf8')).controls;

  section('generate-metadata: an addAggregation( ) override is a widening one only when it decides something', () => {
    const out = JSON.parse(execFileSync(process.execPath,
      [path.join(ROOT, 'scripts', 'generate-metadata.mjs'), '--parse', path.join(FIX, 'metadata', 'add-aggregation.js'), '--base', 'my/lib'], { encoding: 'utf8' }));
    const flag = (name) => out.controls[`my.lib.${name}`]?.widensAggregation === true;
    for (const [name, why] of [
      ['PassesOn', 'bookkeeping, then the inherited call with `arguments`'],
      ['EarlyCall', 'an early return through the same call, past a brace inside a string'],
      ['CallFirst', 'the inherited call first, no return'],
      ['ArrayArgs', 'the arguments as an array'],
      ['Plain', 'no override'],
    ]) assert(!flag(name), `${name} is not flagged: ${why}`);
    for (const [name, why] of [
      ['Forwards', 'forwards to an inner control'],
      ['Branches', 'the inherited call is one arm of a branch on the object'],
      ['NeverCalls', 'never calls up'],
      ['Wraps', 'hands on another object'],
      ['ReturnsEarly', 'returns before the inherited call'],
    ]) assert(flag(name), `${name} is flagged: ${why}`);
  });

  section('the snapshot: which classes still widen their aggregations', () => {
    const controls = snapshot();
    const flagged = Object.keys(controls).filter((k) => controls[k].widensAggregation).sort();
    const expected = ['sap.f.semantic.SemanticControl', 'sap.m.HeaderContainer', 'sap.m.SplitContainer', 'sap.m.semantic.SemanticControl',
      'sap.m.semantic.ShareMenu', 'sap.ui.base.ManagedObject', 'sap.uxap.ObjectPageSubSection'];
    assert(JSON.stringify(flagged) === JSON.stringify(expected), `the overrides that decide, and the class that defines the method (${flagged.join(', ')})`);
    for (const name of ['sap.m.Select', 'sap.ui.table.Table', 'sap.m.Popover', 'sap.m.TabContainer', 'sap.m.upload.UploadSet']) {
      assert(!controls[name].widensAggregation, `${name} passes the call on and is judged by its declared types`);
    }
  });

  section('invalid-aggregation-child: a wrong child in a control whose override passes the call on', () => {
    const src = fs.readFileSync(f('wrongchildtype.view.xml'), 'utf8');
    const got = checkXmlSource(src, { render: false, file: 'wrongchildtype.view.xml' }).findings.filter((x) => x.type === RULE);
    const show = () => got.map((x) => `${x.line}:${x.control} in ${x.parentControl} ${x.member}`).join(' | ') || 'none';
    const has = (control, parent, expected) => got.some((x) => x.control === control && x.parentControl === parent && x.expected === expected && x.severity === 'error');
    assert(has('sap.m.StandardListItem', 'sap.m.Select', 'sap.ui.core.Item'), `a StandardListItem in a Select (${show()})`);
    assert(has('sap.m.Column', 'sap.ui.table.Table', 'sap.ui.table.Column'), `a sap.m.Column in a sap.ui.table.Table (${show()})`);
    assert(has('sap.m.Button', 'sap.ui.table.TreeTable', 'sap.ui.table.Column'), `a subclass is judged with it: a Button in TreeTable columns (${show()})`);
    assert(has('sap.m.IconTabFilter', 'sap.m.TabContainer', 'sap.m.TabContainerItem'), `an IconTabFilter in a TabContainer (${show()})`);
    assert(got.length === 4, `the children these aggregations take - core:Item, core:ListItem, table:Column, TabContainerItem - are not reported (${show()})`);
  });
}
