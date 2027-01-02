/*
 * A literal the class writes into a field the view binds to an enum-typed
 * property, and which is no value of that enum (2027-01): `type = 'E'` in a
 * message row, a typo, a colour name. The other enum rules ask whether such a
 * field may be EMPTY; what it is set to was judged by nobody, and the render
 * gate sees only the rows of the first display, one throw at a time.
 *
 * Asked of OpenUI5 1.154 itself: the setter of every enum-typed property of
 * the snapshot, called with a bogus value - 442 throw, the rest is
 * ENUM_TOLERANT in lib/properties.mjs. The rows below were rendered too, in
 * the browser section.
 *
 * Fixture: test/fixtures/enumfieldinvalid.clas.abap. See
 * test/review/README.md for the harness.
 */
import fs from 'node:fs';
import path from 'node:path';

const RULE = 'enum-field-invalid-value';

/* a list of `rows` whose ObjectStatus binds STATE; `code` runs in check_on_init( ) */
const app = (code, { state = '`{STATE}`', methods = '', decl = '' } = {}) => `CLASS zcl_ev DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_row, name TYPE string, state TYPE string, END OF ty_row.
    TYPES ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA rows TYPE ty_rows.
${decl}ENDCLASS.
CLASS zcl_ev IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    IF client->check_on_navigated( ).
${code}
      client->view_display( z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = \`View\` ns = \`mvc\`
              )->a( n = \`xmlns\` v = \`sap.m\`
              )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
              )->ele( \`List\`
                  )->a( n = \`items\` v = client->_bind( rows )
                  )->ele( \`CustomListItem\`
                      )->tag( \`ObjectStatus\`
                          )->a( n = \`text\` v = \`{NAME}\`
                          )->a( n = \`state\` v = ${state} )->stringify( ) ).
    ENDIF.
  ENDMETHOD.
${methods}ENDCLASS.
`;

export default async function ({ section, assert, f, tempDir, checkAbapSource, checkFiles }) {
  const run = (src, o = {}) => checkAbapSource(src, { render: false, ...o }).findings.filter((x) => x.type === RULE);
  const show = (got) => got.map((x) => `${x.line}:${x.member}=${x.value}`).join(' | ') || 'none';
  const src = fs.readFileSync(f('enumfieldinvalid.clas.abap'), 'utf8');
  const got = run(src).sort((a, b) => a.line - b.line);

  section('enum-field-invalid-value: seeds, attributes, start values, branches and event handlers', () => {
    assert(got.map((x) => x.value).join() === 'Sucess,E,Succes,red,W,Warnning,S,i,Eror', `nine, and only those (${show(got)})`);
    assert(got.every((x) => x.severity === 'error'), 'an error: the view does not render');
    const lines = src.split('\n');
    assert(got.every((x) => lines[x.line - 1].slice(x.column).startsWith(x.value)), `each at its literal (${got.map((x) => `${x.line}:${x.column}`).join()})`);
    assert(/"E" goes into a field the view binds to sap\.m\.MessageStrip type.*did you mean Error\?/.test(got[1]?.message ?? ''), `an ABAP message type is named by UI5's word (${got[1]?.message})`);
  });

  section('enum-field-invalid-value: what the class may still do with the value', () => {
    const silent = (label, code, o) => { const g = run(app(code, o)); assert(!g.length, `${label} (${show(g)})`); };
    const SEED = '      rows = VALUE #( ( name = `a` state = `E` ) ).';
    assert(run(app(SEED)).length === 1, 'the seed on its own is reported');
    silent('a loop that reads and maps the field', `${SEED}\n      LOOP AT rows ASSIGNING FIELD-SYMBOL(<r>).\n        CASE <r>-state.\n          WHEN \`E\`.\n            <r>-state = \`Error\`.\n        ENDCASE.\n      ENDLOOP.`);
    silent('a loop over the rows that carry it', `${SEED}\n      LOOP AT rows ASSIGNING FIELD-SYMBOL(<r>) WHERE state = \`E\`.\n        <r>-state = \`Error\`.\n      ENDLOOP.`);
    silent('a value computed for every row', `${SEED}\n      LOOP AT rows ASSIGNING FIELD-SYMBOL(<r>).\n        <r>-state = state_of( <r>-name ).\n      ENDLOOP.`);
    const LOOP = '      LOOP AT rows ASSIGNING FIELD-SYMBOL(<r>).\n        <r>-state = COND #( WHEN <r>-name = `a` THEN `Error` ELSE `None` ).\n      ENDLOOP.';
    silent('a literal a later loop replaces', `${SEED}\n${LOOP}`);
    assert(run(app(`${LOOP}\n${SEED}`)).length === 1, 'a loop before the seed replaces nothing');
    silent('a field reached by its name', `${SEED}\n      LOOP AT rows ASSIGNING FIELD-SYMBOL(<r>).\n        ASSIGN COMPONENT \`STATE\` OF STRUCTURE <r> TO FIELD-SYMBOL(<s>).\n        <s> = \`Error\`.\n      ENDLOOP.`);
    const ATTR = { decl: '    DATA mv_state TYPE string.\n    METHODS map.\n', state: '`None` )->tag( `Input` )->a( n = `valueState` v = client->_bind( mv_state )' };
    assert(run(app('      mv_state = `E`.', { ...ATTR, methods: '  METHOD map.\n  ENDMETHOD.\n' })).length === 1, 'an attribute written once');
    silent('an attribute a second method writes', '      mv_state = `E`.\n      map( ).', { ...ATTR, methods: '  METHOD map.\n    mv_state = `Error`.\n  ENDMETHOD.\n' });
    silent('a method that may change the table', `${SEED}\n      zcl_map=>run( CHANGING rows = rows ).`);
    silent('a local table of the same name', '', { methods: '  METHOD other.\n    DATA rows TYPE ty_rows.\n    rows = VALUE #( ( name = `a` state = `E` ) ).\n  ENDMETHOD.\n', decl: '    METHODS other.\n' });
    silent('an expression binding', SEED, { state: "`{= ${STATE} === 'E' ? 'Error' : 'None' }`" });
    silent('a formatter', SEED, { state: "`{ path: 'STATE', formatter: '.f' }`" });
    silent('a variable', '      DATA(state) = `E`.\n      rows = VALUE #( ( name = `a` state = state ) ).');
    silent('a copy a loop writes to', '      rows = VALUE #( ( name = `a` state = `Error` ) ).\n      LOOP AT rows INTO DATA(copy).\n        copy-state = `E`.\n      ENDLOOP.');
    const wa = run(app('      DATA(row) = VALUE ty_row( name = `a` state = `E` ).\n      INSERT row INTO TABLE rows.'));
    assert(wa.length === 1 && wa[0].value === 'E', `a row built in a work area (${show(wa)})`);
    const empty = run(app('      rows = VALUE #( ( name = `a` state = `` ) ).'));
    assert(empty.length === 1 && empty[0].value === '', `an empty literal is no value either (${show(empty)})`);
  });

  section('enum-field-invalid-value: a bound field takes the enum value, not its key', () => {
    const view = (v) => run(`CLASS zcl_ek DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA interval TYPE string.
ENDCLASS.
CLASS zcl_ek IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    interval = \`${v}\`.
    client->view_display( z2ui5_cl_ui5_view_builder=>factory(
        )->ele( n = \`View\` ns = \`mvc\`
            )->a( n = \`xmlns\` v = \`sap.m\`
            )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
            )->ele( \`PlanningCalendar\`
                )->ele( \`views\`
                    )->tag( \`PlanningCalendarView\`
                        )->a( n = \`intervalType\` v = client->_bind( interval ) )->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
`);
    assert(view('OneMonth')[0]?.near === 'One Month', 'the key, with the value it stands for');
    assert(!view('One Month').length, 'the value');
  });

  section('enum-field-invalid-value: nothing without the property gate', () => {
    assert(!run(src, { properties: false }).length, 'the enums come from the snapshot');
  });

  section.browser('enum-field-invalid-value: the render gate agrees on the first display', async () => {
    const dir = tempDir('a2l-enum-field-');
    const render = async (code) => {
      const file = path.join(dir, 'zcl_ev.clas.abap');
      fs.writeFileSync(file, app(code));
      const [r] = await checkFiles([file], { render: true });
      return (r.renderErrors ?? []).map(String);
    };
    assert((await render('      rows = VALUE #( ( name = `a` state = `red` ) ).')).some((e) => /is not a value of the enums/.test(e)), 'the setter throws');
    assert(!(await render('      rows = VALUE #( ( name = `a` state = `Error` ) ).')).length, 'a value of the enum renders');
  });
}
