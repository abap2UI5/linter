/*
 * dynpro-statement-in-app - what a report brings along into an app class,
 * from abap2UI5's backlog item linter-dynpro-statement-in-app (2026-12-11).
 * See test/review/README.md for the harness.
 *
 * An abap2UI5 app runs inside an HTTP request: a MESSAGE of type I, S or W
 * is ignored there, one of type E, A or X ends the request with a rollback,
 * and WRITE, CALL SCREEN, the POPUP_* and REUSE_ALV_* function modules and
 * cl_gui_* have no GUI behind them.
 */
const RULE = 'dynpro-statement-in-app';
const app = (body, { intf = true, other = '', frozen = false } = {}) => 'CLASS zcl_dp DEFINITION PUBLIC.\n  PUBLIC SECTION.\n'
  + (intf ? '    INTERFACES z2ui5_if_app.\n' : '') + '    DATA mv TYPE string.\n    METHODS on_event.\n'
  + 'ENDCLASS.\n\nCLASS zcl_dp IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + (frozen ? '    DATA(view) = z2ui5_cl_xml_view=>factory( ).\n    client->view_display( view->stringify( ) ).\n'
    : '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n    client->view_display( view->ele( `Page` )->stringify( ) ).\n')
  + '  ENDMETHOD.\n  METHOD on_event.\n' + body + '\n  ENDMETHOD.\nENDCLASS.\n' + other;

export default async function ({ section, assert, checkAbapSource }) {
  const opts = { render: false };
  const of = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => x.value).join() || 'none';

  section('dynpro-statement-in-app: the statements of a report', () => {
    const cases = [
      ["    MESSAGE `Saved` TYPE 'S'.", 'MESSAGE S', /message_toast_display/],
      ["    MESSAGE i001(zmsg).", 'MESSAGE I', /message_toast_display|message_box_display/],
      ["    MESSAGE e010(zorders) WITH mv.", 'MESSAGE E', /rollback/],
      ["    MESSAGE ID 'ZX' TYPE 'A' NUMBER '001'.", 'MESSAGE A', /rollback/],
      ['    MESSAGE mv TYPE lv_type.', 'MESSAGE', /message_box_display/],
      ['    WRITE: / mv, `x`.', 'WRITE', /view/],
      ['    ULINE.', 'ULINE', /view/],
      ['    SKIP 2.', 'SKIP', /view/],
      ['    CALL SCREEN 100.', 'CALL SCREEN', /nav_app_call/],
      ['    CALL SELECTION-SCREEN 1000.', 'CALL SELECTION-SCREEN', /nav_app_call/],
      ["    SET PF-STATUS 'MAIN'.", 'SET PF-STATUS', /view/],
      ["    SET TITLEBAR 'T1'.", 'SET TITLEBAR', /view/],
      ['    LEAVE TO SCREEN 0.', 'LEAVE TO SCREEN', /nav_app/],
      ["    CALL FUNCTION 'POPUP_TO_CONFIRM' EXPORTING text_question = mv.", 'POPUP_TO_CONFIRM', /popup/],
      ["    CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY' TABLES t_outtab = lt.", 'REUSE_ALV_GRID_DISPLAY', /table/],
      ["    CALL FUNCTION 'F4IF_INT_TABLE_VALUE_REQUEST'.", 'F4IF_INT_TABLE_VALUE_REQUEST', /popup|value help/],
      ['    cl_gui_frontend_services=>gui_download( EXPORTING filename = mv ).', 'cl_gui_frontend_services', /follow_up_action/],
    ];
    for (const [stmt, value, msg] of cases) {
      const got = of(app(stmt));
      assert(got.length === 1 && got[0].value === value && msg.test(got[0].message ?? ''), `${stmt.trim()} (${show(got)}: ${got[0]?.message?.slice(0, 90)})`);
    }
    const lower = of(app("    message `Saved` type 'S'.\n    call screen 100."));
    assert(show(lower) === 'MESSAGE S,CALL SCREEN', `any case (${show(lower)})`);
    const two = of(app("    MESSAGE `a` TYPE 'S'.\n    MESSAGE `b` TYPE 'S'."));
    assert(two.length === 2, `two occurrences are two findings (${two.length})`);
    const frozen = of(app("    MESSAGE `Saved` TYPE 'S'.", { frozen: true }));
    assert(frozen.length === 1, `an app on the frozen builder (${show(frozen)})`);
  });

  section('dynpro-statement-in-app: what is not reported', () => {
    const none = (body, why, more) => {
      const got = of(app(body, more));
      assert(got.length === 0, `${why} (${show(got)})`);
    };
    none("    MESSAGE e001(zmsg) INTO DATA(lv_text).", 'MESSAGE … INTO builds a text');
    none("    MESSAGE ID 'ZX' TYPE 'E' NUMBER '001' INTO mv.", 'MESSAGE ID … INTO');
    none("    MESSAGE e001(zmsg) RAISING not_found.", 'MESSAGE … RAISING');
    none('    DATA message TYPE string.\n    message = `x`.\n    DATA ls_msg TYPE bapiret2.\n    ls_msg-message = message.\n    mv = message.', 'a variable or a component named message');
    none('    DATA(lo) = NEW lcl_x( ).\n    lo->message( ).\n    me->write( ).', 'a method named message or write');
    none('    WRITE mv TO mv.', 'WRITE … TO formats into a variable');
    none("    RAISE EXCEPTION TYPE zcx_x MESSAGE e001(zmsg).", 'RAISE EXCEPTION … MESSAGE');
    none("    CALL FUNCTION 'Z_MY_POPUP_HELPER'.\n    CALL FUNCTION 'BAPI_USER_GET_DETAIL'.", 'another function module');
    none("    CALL TRANSACTION 'SE38'.\n    SUBMIT zreport AND RETURN.", 'CALL TRANSACTION and SUBMIT stay out of a first cut');
    none("    MESSAGE `Saved` TYPE 'S'.", 'a class that is no app', { intf: false });
    none('    DATA lv_ok TYPE abap_bool.', 'nothing',
      { other: "CLASS lcl_report DEFINITION.\nENDCLASS.\nCLASS lcl_report IMPLEMENTATION.\n  METHOD run.\n    WRITE / `x`.\n  ENDMETHOD.\nENDCLASS.\n" });
  });
}
