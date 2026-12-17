/*
 * The non-literal writes of the start path (scalarWrites( ) in
 * lib/reconstruct-model.mjs): a field the start path writes with something
 * other than a literal is a runtime value, so it is not reported as initial
 * on the first display (initialFields, enum-bound-to-initial-field). From the
 * linter's roadmap entry "The reconstructor's last line readers, onto
 * lib/abap-model.mjs" (2026-12-16), after abap2UI5's backlog item
 * linter-reconstructor-onto-abap-model. See test/review/README.md for the
 * harness.
 *
 * The section "real writes" passes before and after the move onto the
 * model; the other sections are fixes of the line reader and fail on main.
 */
const app = (decl, body) => 'CLASS zcl_sw DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA status TYPE string.\n' + decl + 'ENDCLASS.\n\n'
  + 'CLASS zcl_sw IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    IF client->check_on_init( ).\n' + body
  + '\n      client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page`\n        )->tag( `Text` )->a( n = `text` v = client->_bind( status )\n        )->tag( `Text` )->a( n = `tooltip` v = client->_bind( config )\n        )->tag( `Text` )->a( n = `title` v = client->_bind( table ) )->stringify( ) ).\n    ENDIF.\n  ENDMETHOD.\nENDCLASS.\n';
const DECL = '    DATA config TYPE string.\n    DATA table TYPE string.\n';

export default async function ({ section, assert, prepareAbap }) {
  const initial = (body, field = 'STATUS') => prepareAbap(app(DECL, body)).initialFields.has(field);

  section('scalar writes: real writes of the start path count', () => {
    for (const [label, body] of [
      ['an expression', '      status = lo_x->get( ).'],
      ['me-> and a template', '      me->status = |{ sy-uname }|.'],
      ['INTO @', '      SELECT SINGLE name FROM ztab INTO @status.'],
      ['IMPORTING', '      CALL METHOD zcl_x=>read IMPORTING ev_status = status.'],
      ['MOVE … TO', '      MOVE lv_x TO status.'],
      ['MOVE-CORRESPONDING … TO me->', '      MOVE-CORRESPONDING ls_x TO me->status.'],
      ['?=, upper case', '      STATUS ?= LO_X.'],
      ['CHANGING, among other actuals', '      zcl_x=>fill( EXPORTING iv_id = 1 CHANGING cv_status = status ).'],
      ['RECEIVING', '      CALL METHOD zcl_x=>get RECEIVING rv_status = status.'],
      ['INTO TABLE @', '      SELECT name FROM ztab INTO TABLE @status.'],
    ]) assert(!initial(body), `${label}: not initial`);
  });

  section('scalar writes: a line inside another statement is no assignment', () => {
    for (const [label, body] of [
      ['a component of a VALUE #( ) row', '      DATA(rows) = VALUE ztt_rows(\n        ( id = 1\n          status = lv_x ) ).'],
      ['a named argument on its own line', '      zcl_x=>run(\n        iv_id = 1\n        status = lv_x ).'],
      ['a condition of a WHERE', '      SELECT SINGLE name FROM ztab INTO @DATA(lv_name)\n        WHERE id = 1 AND\n        status = lv_x.'],
    ]) assert(initial(body), `${label}: status stays initial`);
  });

  section('scalar writes: a write behind another statement on its line counts', () => {
    assert(!initial('      IF client IS BOUND. status = lo_x->get( ). ENDIF.'), 'status is written on the start path');
  });

  section('scalar writes: an attribute of a class is no write of a name like the class', () => {
    assert(initial('      config=>mode = lv_x.', 'CONFIG'), 'config=>mode = … leaves the attribute config initial');
  });

  section('scalar writes: INTO and MOVE … TO in a literal or before a field symbol name nothing', () => {
    assert(initial("      DATA(lv_hint) = 'Move the row to status'."), 'MOVE … TO in a literal');
    assert(initial('      DATA(lv_hint) = `Type the code into status`.'), 'INTO in a literal');
    assert(initial('      INSERT ls_row INTO TABLE <rows>.', 'TABLE'), 'INTO TABLE <rows> names no table');
  });

  /* The literal a statement gives is the start path's seed, whatever line
   * it is on and however the target is spelled - the line reader took
   * `me->status = 'A'.` and a literal on the next line for runtime writes,
   * so the first display showed the class-wide value (the handler's B). */
  section('scalar writes: a literal assignment is a seed in every spelling', () => {
    const handler = '  METHOD on_event.\n    status = `B`.\n  ENDMETHOD.\n';
    // the handler after main( ): its B is the class's last literal
    const withHandler = (body) => app(DECL, body).replace('ENDCLASS.\n\nCLASS zcl_sw IMPLEMENTATION.\n', '  PRIVATE SECTION.\n    METHODS on_event.\nENDCLASS.\n\nCLASS zcl_sw IMPLEMENTATION.\n').replace(/ENDCLASS\.\n$/, `${handler}ENDCLASS.\n`);
    for (const [label, body] of [
      ['me->', '      me->status = `A`.'],
      ['the literal on the next line', '      status =\n        `A`.'],
    ]) {
      const got = prepareAbap(withHandler(body)).initModel.STATUS;
      assert(got === 'A', `${label}: the first display shows the start path's A (got ${JSON.stringify(got)})`);
    }
  });

  /* `&&=` and the arithmetic assignments write a runtime value; the reader
   * counted neither (2026-12-16), so a field the start path only appends to
   * or counts up was reported initial on the first display. */
  section('scalar writes: a compound assignment is a write', () => {
    for (const op of ['&&=', '+=', '-=', '*=', '/=']) {
      assert(!initial(`      status ${op} lo_x->get( ).`), `status ${op} …: not initial`);
    }
    assert(!initial('      ME->STATUS &&= `x`.'), 'me-> and upper case: not initial');
  });

  /* An EXPORTING actual reads its value; after an IMPORTING in the same
   * call the reader took it for one more IMPORTING actual (2026-12-16). */
  section('scalar writes: an EXPORTING actual after IMPORTING is no write', () => {
    for (const [label, body] of [
      ['CALL METHOD', '      CALL METHOD zcl_x=>run\n        IMPORTING ev_id = lv_id\n        EXPORTING iv_status = status.'],
      ['a functional call', '      zcl_x=>run( IMPORTING ev_id = lv_id EXPORTING iv_status = status ).'],
    ]) assert(initial(body), `${label}: status stays initial`);
    assert(!initial('      zcl_x=>run( EXPORTING iv_id = 1 IMPORTING ev_status = status EXPORTING iv_x = 2 ).'), 'an IMPORTING actual between two EXPORTING ones is a write');
  });
}
