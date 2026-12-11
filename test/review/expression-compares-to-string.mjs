/*
 * expression-compares-boolean-to-string - an expression binding that compares
 * an abap_bool or a numeric attribute with a string literal, from abap2UI5's
 * backlog item linter-expression-compares-boolean-to-string (2026-12-11).
 * See test/review/README.md for the harness.
 *
 * abap2UI5 writes an abap_bool as a JSON boolean and a number as a number:
 * `{= ${/MV_FLAG} === 'X' }` and `{= ${/MV_COUNT} === '0' }` are false for
 * every value. The view loads; the control is never visible.
 */
const RULE = 'expression-compares-boolean-to-string';
const DEFS = '    DATA mv_locked TYPE abap_bool.\n    DATA mv_count TYPE i.\n    DATA mv_amount TYPE p LENGTH 10 DECIMALS 2.\n'
  + '    DATA mv_text TYPE string.\n    DATA mv_char TYPE c LENGTH 1.\n    DATA mv_ddic TYPE zde_flag.\n    DATA mv_xsd TYPE xsdboolean.\n'
  + '    TYPES: BEGIN OF ty_s_row, active TYPE abap_bool, name TYPE string, END OF ty_s_row.\n    DATA mt_rows TYPE STANDARD TABLE OF ty_s_row WITH EMPTY KEY.\n';
const app = (chain) => 'CLASS zcl_ex DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n' + DEFS
  + 'ENDCLASS.\n\nCLASS zcl_ex IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
const strip = (expr) => `        )->tag( \`MessageStrip\` )->a( n = \`text\` v = \`x\` )->a( n = \`visible\` v = ${expr}`;

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const of = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => `${x.value}:${x.kind}`).join() || 'none';

  section('expression-compares-boolean-to-string: a boolean or a number against a string literal', () => {
    const tpl = of(app(strip("|\\{= ${ client->_bind( mv_locked ) } === 'X' \\}|")));
    assert(tpl.length === 1 && tpl[0].value === '/MV_LOCKED' && tpl[0].kind === 'boolean', `abap_bool === 'X', from a template (${show(tpl)})`);
    assert(/true/.test(tpl[0]?.message ?? ''), 'the message names the value the model carries');
    const b = (name) => `\${ client->_bind( ${name} ) }`;
    const cases = [
      [`|\\{= ${b('mv_locked')} == 'X' \\}|`, 'boolean'],
      [`|\\{= ${b('mv_locked')} !== '' \\}|`, 'boolean'],
      [`|\\{= ${b('mv_locked')} != "X" \\}|`, 'boolean'],
      [`|\\{= 'X' === ${b('mv_locked')} \\}|`, 'boolean'],
      [`|\\{= ${b('mv_xsd')} === 'true' \\}|`, 'boolean'],
      [`|\\{= ${b('mv_count')} === '0' \\}|`, 'number'],
      [`|\\{= ${b('mv_amount')} !== '0.00' \\}|`, 'number'],
      [`|\\{= ${b('mv_text')} === 'A' && ${b('mv_locked')} === 'X' \\}|`, 'boolean'],
    ];
    for (const [expr, kind] of cases) {
      const got = of(app(strip(expr)));
      assert(got.length === 1 && got[0].kind === kind, `${expr} (${show(got)})`);
    }
    // a field of a row, relative to the row a template is bound against
    const row = of(app("        )->ele( `List` )->a( n = `items` v = client->_bind( mt_rows ) )->tag( `StandardListItem` )->a( n = `title` v = `{NAME}` )->a( n = `visible` v = `{= ${ACTIVE} === 'X' }`"));
    assert(row.length === 1 && row[0].value === 'ACTIVE', `a boolean field of a row (${show(row)})`);
  });

  section('expression-compares-boolean-to-string: what is not reported', () => {
    const none = (expr, why) => {
      const got = of(app(strip(expr)));
      assert(got.length === 0, `${why} (${show(got)})`);
    };
    const b = (name) => `\${ client->_bind( ${name} ) }`;
    none(`|\\{= ${b('mv_text')} === 'A' \\}|`, 'a string attribute');
    none(`|\\{= ${b('mv_char')} === 'X' \\}|`, 'a char1 flag that is no abap_bool');
    none(`|\\{= ${b('mv_ddic')} === 'X' \\}|`, 'a type this source does not show');
    none(`|\\{= ${b('mv_locked')} === true \\}|`, 'the boolean compared with a boolean');
    none(`|\\{= ${b('mv_locked')} \\}|`, 'the path alone');
    none(`|\\{= ${b('mv_count')} == '0' \\}|`, 'a number under == (true in JavaScript)');
    none(`|\\{= ${b('mv_count')} === 0 \\}|`, 'a number compared with a number');
    none("`{= ${device>/system/phone} === 'X' }`", 'a named model');
    none("`{= ${path:'/MV_LOCKED', formatter:'.fmt'} === 'X' }`", 'a formatter in between');
    none('client->_bind( mv_locked )', 'no expression');
  });
}
