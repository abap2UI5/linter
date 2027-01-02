/*
 * An event argument UI5 cannot evaluate, and what a bare brace really does.
 *
 * `${$parameters>/selectedItem}?.getKey()` is JavaScript and no expression of
 * UI5: EventHandlerResolver hands the WHOLE handler to ExpressionParser when
 * the event fires, the parser throws, and the event never reaches the app.
 * `$source.getValue()` and `JSON.stringify( … )` are quieter: the handler
 * knows `$event` and `$controller` only, reading from anything else raises
 * inside the evaluation, and ExpressionParser catches it, logs a warning and
 * returns - no event either.
 *
 * Every form below was asked of UI5 1.154 itself: an Input in the render
 * page with the handler as abap2UI5 writes it (`.eB(['E'], <argument>)`), its
 * change event fired, and the controller's eB( ) noting what it was called
 * with. `LOST`: eB( ) was not called. `empty`: called with undefined or false.
 * The same resolver and parser lines stand in 1.71.66.
 *
 * Fixture: test/fixtures/eventexpression.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'node:fs';

const RULE = 'event-arg-invalid-expression';
const BRACE = 'event-arg-unresolved';
const LOST = ['syntax', 'path-lost', 'name-lost', 'path', 'expression'];

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('eventexpression.clas.abap'), 'utf8');
  const found = (code) => checkAbapSource(code, { render: false }).findings.filter((x) => x.type === RULE || x.type === BRACE);
  const FIRST = "`${$parameters>/value} ?? ''`";
  /* the fixture's first argument written as `arg`, and only what is said of it */
  const line = src.slice(0, src.indexOf(FIRST)).split('\n').length;
  const only = (arg, code = src) => found(code.replace(FIRST, () => arg)).filter((x) => x.line === line);
  const applied = (arg) => {
    const code = src.replace(FIRST, () => arg);
    const fix = found(code).find((x) => x.line === line)?.fixes?.[0];
    if (!fix) return null;
    const out = code.slice(0, fix.start) + fix.text + code.slice(fix.end);
    return out.split('\n')[line - 1].match(/arg = `([^`]*)`/)[1];
  };

  section('event-arg-invalid-expression: what UI5 cannot evaluate', () => {
    const got = found(src);
    const show = got.map((x) => `${x.line}:${x.why}:${x.reason}`).join(' | ') || 'none';
    assert(got.map((x) => x.why).join() === 'syntax,name-lost,path-lost,path-empty,name-lost,path-lost', `six arguments, and only those (${show})`);
    assert(got.every((x) => x.type === RULE && x.severity === 'error'), `one rule, errors (${show})`);
    assert(/\?\? is not part of its syntax\) — the handler throws when it fires and the event never reaches the app/.test(got[0]?.message ?? ''), `the message (${got[0]?.message})`);
    assert(/not JSON — reading from it fails/.test(got[4]?.message ?? ''), `a literal joined with && is read whole (${got[4]?.message})`);
    assert(/the action never runs/.test(got[5]?.message ?? ''), `a frontend action wired in the view (${got[5]?.message})`);
  });

  section('event arguments: form by form, as UI5 1.154 answers', () => {
    const want = {
      LOST: ['${$parameters>/selectedItem}?.getKey()', "${$parameters>/value} == 'A' ? 'x' : 'y'", "$event.getSource().getId() === 'a' ? 'x'",
        '$parameters.value', '$source>/value', '$event>/id', '$event.getSource().getId(', "${$parameters>/value}.replace(/a/g, 'b')",
        '$event.getSource().getId() + sap.ui.version', '${$parameters>/value}; ${$source>/value}', '$Event.getSource().getId()',
        '${= $event.getSource().getId()}', '${$parameters>/value} ? Math.max(1,2) : 0', '$event.getId() + String(1)', '$5.00', '$ amount',
        '{/X}', '{COL}', '{$source>/value}', '{0/field}', '{= ${$parameters>/value} }', "{= 'x' }"],
      empty: ['$value', '$event>sId', '$source>value'],
      fine: ['${$source>/value}', '${$source>value}', '${$parameters>value}', "$event.getParameter('value')", '${$parameters>/value}, ${$source>/value}',
        "${$parameters>/value} ? undefined : ''", '$event', '$event.getId())', "$event.getId() + '${='", "${path: '$source>/value'}",
        '{a:1}', '{}', '{value: $event.getId(), n: 1}', '{ a: ${$source>/value} }', "{path: '$source>/value'}", '{0} selected'],
    };
    const wrong = [];
    for (const [answer, args] of Object.entries(want)) {
      for (const arg of args) {
        const got = only(`\`${arg}\``);
        const says = got.length === 0 ? 'fine' : got.length > 1 ? 'twice' : LOST.includes(got[0].why) ? 'LOST' : 'empty';
        if (says !== answer) wrong.push(`${arg}: ${says}, UI5: ${answer}`);
      }
    }
    assert(wrong.length === 0, `each form (${wrong.join(' | ') || 'all'})`);
  });

  section('event arguments: what the source does not decide', () => {
    assert(only('`$source.getValue()` && lv_more').length === 0, 'a value the class composes');
    assert(only('|$source.{ lv_getter }()|').length === 0, 'a template with an embedded expression');
    assert(only('|$source.getValue()|').length === 1, 'a template without one is a literal');
    assert(only('`${$source>/value} + foo.bar`').length === 0, 'a bare name nobody listed');
    assert(only('|\\{ID: { lv_id }\\}|').length === 0, 'an object with an interpolated value');
    assert(only('`{COL}` s_ctrl = VALUE #( check_arg_literal = abap_true )').length === 0, 'check_arg_literal: the brace is text on purpose');
    assert(only('`$source.getValue()` s_ctrl = ls_ctrl').length === 0, 'options the source does not spell');
    const required = src.replace('v = `sap.ui.core.mvc`', "v = `sap.ui.core.mvc`\n )->a( n = `core:require` v = `{Math: 'my/Math'}`");
    assert(found(required.replace(FIRST, () => '`${$source>/value} + Math.max(1,2)`')).filter((x) => x.reason === 'Math').length === 0, 'a name core:require brings in');
    const queued = src.replace('client->view_display(', 'client->follow_up_action( val = client->cs_event-clipboard_copy t_arg = VALUE #( ( `$5.00` ) ) ).\n      client->view_display(');
    assert(found(queued).length === found(src).length, 'an action queued as a statement travels as JSON');
    const veto = (expr) => only(`\`x\` s_ctrl = VALUE #( prevent_default_expr = \`${expr}\` )`).length;
    assert(veto("${$parameters>/value}?.length") === 1 && veto("${$parameters>/value}.indexOf('A') >= 0") === 0, 'prevent_default_expr is read too');
  });

  section('event arguments: the fixes', () => {
    const want = {
      '$source>/value': '${$source>/value}', "$parameters>/value + 'x'": "${$parameters>/value} + 'x'",
      '$source.getValue()': '$event.getSource().getValue()', '$parameters.value': '$event.getParameters().value',
      '$event>sId': '$event.getId()', '$Event.getId()': '$event.getId()',
      // another defect is left in the argument: no fix
      '$source.getValue() ?? 1': null, '$source>/value + $parameters>/value': null, '$event>/id': null, '$value': null,
      '{COL}': '${COL}', '{= ${COL} + 1 }': '${COL} + 1', "{= 'x' }": null, '{COL': null,
    };
    const wrong = Object.entries(want).filter(([a, w]) => applied(`\`${a}\``) !== w).map(([a]) => `${a} -> ${applied(`\`${a}\``)}`);
    assert(wrong.length === 0, `each fix (${wrong.join(' | ') || 'all'})`);
    assert(only('`{COL`')[0]?.why === 'text', 'a brace that does not close is sent as text');
  });
}
