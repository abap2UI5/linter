/*
 * The binding parser's verdict without a browser (2027-01).
 * invalid-expression-binding counted braces and parentheses and left "anything
 * subtler to the runtime" - and the runtime's answer to `{= ${/N} === }`, a
 * `?` without its `:`, `==` for `===`, a `{` that is never closed or a
 * binding-info object with a value missing is a view that does not load. The
 * render gate reported each of them; a run without it (`--no-render`, an
 * editor's live check, the web build) reported none.
 *
 * lib/binding-syntax.mjs follows BindingParser.complexParser,
 * ExpressionParser.parse and JSTokenizer.parseJS of OpenUI5 1.154. It was
 * held against the real modules, loaded into node, on 445,000 generated
 * values (random token sequences, and grammar-built expressions with one
 * mutation): no value was accepted by one and rejected by the other. On
 * samples-controls, whose 690 views all load in its CI, it judged about 6,000
 * values with a brace - some 500 expression bindings and 560 binding-info
 * objects among them - and reported nothing.
 *
 * Fixture: test/fixtures/bindingsyntax.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'fs';
import { bindingSyntaxError } from '../../lib/binding-syntax.mjs';

const EXPRESSION = 'invalid-expression-binding';
const BINDING = 'invalid-binding-syntax';

export default async function ({ section, assert, f, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const src = fs.readFileSync(f('bindingsyntax.clas.abap'), 'utf8');
  const all = checkAbapSource(src, opts).findings;
  const got = all.filter((x) => x.type === EXPRESSION || x.type === BINDING);
  const lineOf = (needle) => src.slice(0, src.indexOf(needle)).split('\n').length;
  const at = (needle) => got.filter((x) => x.line === lineOf(needle));
  const show = () => got.map((x) => `${x.line}:${x.type}(${x.reason})`).join(' | ') || 'none';
  const xml = (value, attr = 'text') => `<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">\n  <Button ${attr}="${value}"/>\n</mvc:View>\n`;
  const inXml = (value, attr) => checkXmlSource(xml(value, attr), { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === EXPRESSION || x.type === BINDING);

  section('invalid-expression-binding: an expression UI5 cannot parse, with the parser\'s reason', () => {
    assert(got.filter((x) => x.type === EXPRESSION).length === 4, `four expressions the parser rejects (${show()})`);
    const open = at('=== \\}|')[0];
    assert(open?.type === EXPRESSION && open.reason === 'unexpected }' && open.severity === 'error',
      `an operator without its right operand (${show()})`);
    assert(/UI5 cannot parse the expression binding \(unexpected }\) — the view fails to load/.test(open?.message ?? ''), `the message says what happens (${open?.message})`);
    assert(at('? \'many\' \\}|')[0]?.reason === '} where : is expected', `a ? without its : (${show()})`);
    assert(at('== 1 \\}|')[0]?.reason === "'=' where an operator or the closing } is expected", `== is not an operator of the expression binding (${show()})`);
    assert(at('+ \'open \\}|')[0]?.reason === 'a string that is never closed', `a string that swallows the closing brace, behind text (${show()})`);
  });

  section('invalid-binding-syntax: a { that is never closed, a binding-info object that is none', () => {
    assert(got.filter((x) => x.type === BINDING).length === 4, `four bindings the parser rejects (${show()})`);
    const text = at('`Use { to open a block`')[0];
    assert(text?.type === BINDING && text.reason === 'a { that is never closed' && text.severity === 'error'
      && /cannot parse it \(a \{ that is never closed\) — the view fails to load; close the binding, or write a brace that is text as \\\{/.test(text.message),
      `a brace meant as text (${text?.message})`);
    assert(at('formatOptions: \\{groupingEnabled: true\\}|')[0]?.reason === "the end of the value where ',' or '}' is expected", `the outer brace is missing (${show()})`);
    assert(at('type: \\}|')[0]?.reason === "'}' where a value is expected", `a key without a value (${show()})`);
    assert(at('\\{path: { client->_bind_path( count ) }\\}|')[0]?.reason === "'/' where a value is expected", `a path without its quotes (${show()})`);
  });

  section('the binding syntax rules: what UI5 parses is not reported, and a value read in part is not judged', () => {
    const clean = lineOf('" ---- an expression the parser rejects');
    assert(!got.some((x) => x.line < clean), `the valid expressions, the binding-info object, escaped braces and {0} report nothing (${show()})`);
    const partial = lineOf('" ---- a piece the reconstructor cannot read');
    assert(!got.some((x) => x.line > partial), `a template with a piece the reconstructor could not read is not the value UI5 parses (${show()})`);
    assert(got.length === 8, `eight findings in all (${show()})`);
  });

  section('the binding syntax rules: the old count of braces stays, and only what the binding parser reads is parsed', () => {
    // one } too many: UI5 shows it as text, the parser accepts it - still nobody means it
    const extra = inXml("{= ${/N} > 1 ? 'many' : 'one' }}");
    assert(extra.length === 1 && extra[0].type === EXPRESSION && extra[0].reason === undefined && /unbalanced braces\/parens/.test(extra[0].message),
      `a brace the parser reads as text is reported as unbalanced, as before (${extra.map((x) => x.message).join(' | ')})`);
    // an event goes through the event handler resolver, not the binding parser
    assert(inXml('.onPress({ unfinished', 'press').length === 0, 'an event attribute is not a binding');
    // both rules in a raw XML view, position included
    const raw = inXml('{= ${/N} + }');
    assert(raw.length === 1 && raw[0].type === EXPRESSION && raw[0].reason === 'unexpected }' && raw[0].line === 2, `an XML view is judged the same way (${raw.map((x) => `${x.line}:${x.reason}`).join(' | ')})`);
    const never = inXml('{/NAME');
    assert(never.length === 1 && never[0].type === BINDING, `and so is an unclosed path (${never.map((x) => x.type).join(' | ')})`);
    // a raw JSON literal has a rule of its own, with its own way out
    const json = checkXmlSource(xml('{&quot;a&quot;: }'), { render: false, file: 'x.view.xml' }).findings.map((x) => x.type);
    assert(json.includes('json-literal-in-attribute') && !json.includes(BINDING), `a JSON literal is json-literal-in-attribute's alone (${json.join(', ')})`);
  });

  section('bindingSyntaxError: the grammar, value by value', () => {
    const accepted = [
      'plain text', '{/NAME}', 'Total: {/A} of {B}', '{model>/path}', '\\{not a binding\\}', '{0}', '{}',
      "{path: '/A', type: 'sap.ui.model.type.Integer', formatOptions: {groupingEnabled: true}}",
      "{parts: [{path: '/A'}, {path: '/B'}], formatter: '.f'}", '{ path : "/A" , events : { change : ".x" } }',
      "{= ${/A} > 1 ? 'many' : 'one' }", '{:= ${/A} + 1 }', '{= %{/A} === 1 }', '{= -${/A} + +1 }',
      '{= Math.max(${/A}, 2) + [1, , 3].length }', "{= ${path: '/A', type: 'x'} ? ${/B}.length : encodeURIComponent('a}b') }",
      "{= !${/A} && typeof ${/B} === 'string' || ${/C} in {a: 1, 'b': 2} }", '{= ${/A} === 1 ? 2 : ${/B} === 3 ? 4 : 5 }',
      '{= ${/A}[0].x(1)(2) }', "{= ${/A} > 1 ? 'many' : 'one' }}", "{= 'it\\'s } fine' }", 'a {= 1 } b {= 2 } c',
    ];
    const rejected = [
      ['{NAME', false], ['text { more', false], ["{path: '/A', type: }", false], ['{path: /A}', false], ["{parts: [{path: '/A'}, ], formatter: '.f'}", false],
      ["{path: '/A' formatter: '.f'}", false], ["{path: '/A', type: 'unclosed}", false],
      ['{= ${/A} === }', true], ['{= ${/A} > 1 ? 1 }', true], ['{= ${/A} > 1 && }', true], ['{= ${/A} == 1 }', true], ['{= ${/A} != 1 }', true],
      ['{= ${/A} ! ${/B} }', true], ['{= ${/A}. }', true], ["{= 'abc }", true], ['{= ${/A', true], ['{= (${/A} }', true], ['{= }', true], ['{= 1 2 }', true],
      ['{= Math.max(${/A}, ) }', true], ['{= [1, 2 }', true], ['{= {a 1} }', true], ['{= ${/A} + 1', true], ['{:= ${/A} ? }', true],
    ];
    const wronglyRejected = accepted.filter((v) => bindingSyntaxError(v) !== null);
    assert(wronglyRejected.length === 0, `what UI5 parses is accepted (${wronglyRejected.join(' | ') || 'all'})`);
    const wronglyAccepted = rejected.filter(([v, expression]) => bindingSyntaxError(v)?.expression !== expression).map(([v]) => v);
    assert(wronglyAccepted.length === 0, `what UI5 rejects is rejected, and told apart as expression or binding (${wronglyAccepted.join(' | ') || 'all'})`);
    const where = bindingSyntaxError('Total: {= ${/A} === }');
    assert(where?.at === 20 && where.reason === 'unexpected }', `the offset is into the value (${where?.at})`);
  });
}
