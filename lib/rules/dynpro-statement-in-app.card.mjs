import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'dynpro-statement-in-app',
  summary: 'a dialog statement of classic ABAP in an app class: `MESSAGE` without `INTO`, `WRITE`, `CALL SCREEN`, a `POPUP_*` function module, `cl_gui_*`',
  detail: 'An abap2UI5 app runs inside an HTTP request. There a `MESSAGE` of type I, S or W is ignored - the user sees nothing - and one of type E, A or X ends the request with a database rollback instead of showing a text (ABAP keyword documentation, "Behavior of Messages" under ICF). `WRITE`, `ULINE` and `SKIP` have no list to write to; `CALL SCREEN`, `CALL SELECTION-SCREEN`, `SET PF-STATUS`, `SET TITLEBAR` and `LEAVE TO SCREEN` have no dynpro; the `POPUP_*`, `REUSE_ALV_*` and `F4IF_*` function modules and the `cl_gui_*` classes need the SAP GUI. All of it is valid ABAP and activates - it is what a report moved into an app class carries along. Read in every method of the app class. Not reported: `MESSAGE … INTO` (it builds a text), `MESSAGE … RAISING`, `RAISE EXCEPTION … MESSAGE`, `WRITE … TO`, a variable, component or method named `message` or `write`, and `SUBMIT` / `CALL TRANSACTION`.',
  example: `METHOD on_event.
  save( ).
  MESSAGE \`Order saved\` TYPE 'S'.
ENDMETHOD.`,
  remedy: `METHOD on_event.
  save( ).
  client->message_toast_display( \`Order saved\` ).
ENDMETHOD.`,
});
