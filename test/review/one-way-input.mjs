/*
 * An input control bound in a form UI5 never writes back (2027-01).
 * `selected = {= ${/STATUS} === 'X' }` on a CheckBox shows the value, takes
 * the click, and the ABAP attribute keeps the old one.
 * editable-control-without-binding asked only whether the value is bound.
 *
 * Which forms those are was asked of UI5 1.154 itself: an Input in the render
 * page, a TwoWay JSONModel, the value set as an edit sets it. Written back:
 * `{/A}`, `{path: '/A'}` with or without a type, and - against expectation -
 * `{parts: [...]}` without a formatter. Not written back: an expression, text
 * around a binding, two bindings in a row, a formatter, `mode: 'OneWay'`.
 *
 * Fixture: test/fixtures/onewayinput.clas.abap. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';
import { oneWayReason } from '../../lib/binding-syntax.mjs';

const RULE = 'one-way-binding-on-input';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const src = fs.readFileSync(f('onewayinput.clas.abap'), 'utf8');
  const got = checkAbapSource(src, { render: false }).findings.filter((x) => x.type === RULE);
  const show = () => got.map((x) => `${x.line}:${x.control}:${x.why}`).join(' | ') || 'none';
  const xml = (body) => checkXmlSource(`<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">\n${body}\n</mvc:View>\n`, { render: false, file: 'x.view.xml' })
    .findings.filter((x) => x.type === RULE).length;

  section('one-way-binding-on-input: an expression, a composite, a formatter', () => {
    assert(got.map((x) => x.why).join() === 'expression,composite,composite,formatter', `four inputs, and only those (${show()})`);
    const box = got[0];
    assert(box?.control === 'sap.m.CheckBox' && box.member === 'selected' && box.severity === 'warning', `the CheckBox (${show()})`);
    assert(/its selected is an expression binding, which UI5 reads one way only — what the user enters never reaches the model/.test(box?.message ?? ''), `the message (${box?.message})`);
  });

  section('one-way-binding-on-input: what else may carry the value', () => {
    assert(xml('<ComboBox value="{= ${/A} }" selectedKey="{/KEY}"/>') === 0, 'a second value property that is two-way');
    assert(xml('<ComboBox value="{= ${/A} }" selectedKey="{= ${/KEY} }"/>') === 1, 'two value properties, both one-way: one finding');
    assert(xml('<RadioButtonGroup selectedIndex="{/I}"><RadioButton selected="{= ${/I} === 0 }"/></RadioButtonGroup>') === 0, 'a RadioButton whose group is bound');
    assert(xml('<RadioButton selected="{= ${/I} === 0 }"/>') === 1, 'a RadioButton on its own');
    assert(xml('<Input value="{= ${/A} }" enabled="false"/>') === 0, 'a control switched off');
    assert(xml('<CheckBox selected="{= ${/A} }" displayOnly="true"/>') === 0 && xml('<CheckBox selected="{= ${/A} }" displayOnly="false"/>') === 1, 'a control that only displays');
    const templated = '<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc" xmlns:template="http://schemas.sap.com/sapui5/extension/sap.ui.core.template/1">\n<Input value="{= ${field>BINDING} }"/>\n</mvc:View>\n';
    assert(!checkXmlSource(templated, { render: false, file: 'x.view.xml' }).findings.some((x) => x.type === RULE), 'a templated document, whose expressions the preprocessor resolves');
  });

  section('oneWayReason: form by form, as UI5 1.154 answers', () => {
    const want = {
      '{/A}': null, '{NAME}': null, "{path: '/A'}": null, "{path: '/A', type: 'sap.ui.model.type.String'}": null,
      "{parts: ['/A', '/B']}": null, "{path: '/A', mode: 'OneWay'}": null, text: null, '\\{/A\\}': null, '{/A': null,
      '{= ${/A} }': 'expression', '{:= ${/A} }': 'expression', 'x {= ${/A} }': 'expression',
      // XML templating puts the binding this writes in its place
      "{= '{' + ${field>NAME} + '}' }": null, "{= ${/A} + ' a' }": 'expression',
      '{/A} {/B}': 'composite', 'EUR {/A}': 'composite', '\\{{/A}\\}': 'composite',
      "{path: '/A', formatter: '.f'}": 'formatter', "{parts: ['/A', '/B'], formatter: '.f'}": 'formatter',
    };
    const wrong = Object.entries(want).filter(([v, w]) => oneWayReason(v) !== w).map(([v]) => `${v} -> ${oneWayReason(v)}`);
    assert(wrong.length === 0, `each form (${wrong.join(' | ') || 'all'})`);
  });
}
