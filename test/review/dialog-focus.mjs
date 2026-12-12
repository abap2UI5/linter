/*
 * dialog-without-initial-focus (opt-in) - a popup that opens with the focus
 * in a field that brings up the on-screen keyboard. From a consumer app
 * (2026-12): shop-floor users on touch scanners got the keyboard with every
 * popup, because the Dialog focused the first focusable element it found -
 * a table's SearchField; the fix there was `initialFocus` pointing at the
 * dialog's own id. Fixture: test/fixtures/dialogfocus.clas.abap. See
 * test/review/README.md for the harness.
 *
 * The order is UI5's (1.71 and 1.154): a Dialog looks in its custom header,
 * subHeader, content, then buttons; a Popover takes a begin/end button
 * before its content.
 */
import fs from 'fs';

const RULE = 'dialog-without-initial-focus';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const on = { render: false, rules: { [RULE]: true } };
  const src = fs.readFileSync(f('dialogfocus.clas.abap'), 'utf8');
  const of = (r) => r.findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.control}:${x.value}@${x.line}`).join(', ') || 'none';
  const lineOf = (needle, nth = 0) => {
    let at = -1;
    for (let i = 0; i <= nth; i++) at = src.indexOf(needle, at + 1);
    return src.slice(0, at).split('\n').length;
  };

  section('dialog-without-initial-focus: the first field a popup focuses opens a keyboard', () => {
    const got = of(checkAbapSource(src, on));
    const table = got.find((x) => x.value === 'sap.m.SearchField');
    assert(table?.control === 'sap.m.Dialog' && table.member === 'initialFocus' && table.severity === 'hint'
      && table.line === lineOf('->ele( `Dialog`'), `the table's SearchField, ahead of the beginButton written first (${show(got)})`);
    assert(/initialFocus/.test(table?.message || ''), 'the message names the remedy');
    const popover = got.find((x) => x.control === 'sap.m.Popover');
    assert(popover?.value === 'sap.m.TextArea' && popover.line === lineOf('->ele( `Popover`'), `a Popover without buttons (${show(got)})`);
    const nested = got.find((x) => x.value === 'sap.m.Input');
    assert(nested?.line === lineOf('->ele( `Dialog`', 4), `a Dialog in dependents is judged as a popup of its own (${show(got)})`);
    assert(got.length === 3, `three in all (${show(got)})`);
  });

  section('dialog-without-initial-focus: what is not reported', () => {
    const got = of(checkAbapSource(src, on));
    const at = (n) => lineOf('->ele( `Dialog`', n);
    assert(!got.some((x) => x.line === at(1)), 'initialFocus set (xDialog)');
    assert(!got.some((x) => x.line === at(2)), 'CheckBox, RadioButton, Switch and a disabled Input - no keyboard');
    assert(!got.some((x) => x.line === at(3)), 'a Select ahead of the Input takes the focus; the dependents are not the content');
    assert(!got.some((x) => x.line === lineOf('->ele( `Popover`', 1)), 'a Popover focuses its endButton first');
    assert(of(checkAbapSource(src, { render: false })).length === 0, 'opt-in: silent unless the rules block switches it on');
    const xml = (body) => of(checkXmlSource(`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Page><dependents>${body}</dependents></Page></mvc:View>`, on));
    assert(xml('<Dialog><IconTabHeader><items><IconTabFilter text="a"/></items></IconTabHeader><SearchField/></Dialog>').length === 0,
      'a focusable control the rule does not list ends the search - it may take the focus');
    assert(xml('<Dialog><Input editable="false"/><Input/></Dialog>').length === 0, 'a read-only field takes the focus and opens no keyboard');
    assert(xml('<Dialog><Input visible="false"/><Text text="x"/><Input/></Dialog>').length === 1, 'an invisible field is skipped, a Text walked past');
  });
}
