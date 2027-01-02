import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'session-state-lost',
  summary: 'a `CLASS-DATA` attribute filled in one roundtrip and read in another, or an ENQUEUE lock one roundtrip takes and a later event releases',
  detail: 'abap2UI5 runs stateless by default: every roundtrip is an ABAP session of its own, and what connects two of them is the draft - the app INSTANCE. A `CLASS-DATA` attribute is not part of the instance: filled in the `check_on_init( )` branch it is initial again when the user presses the first button, so the save writes an empty row, a loop over the table does nothing and a static object reference is unbound. An `ENQUEUE_*` lock goes the same way: taken when the record is opened and released by the SAVE event, it is gone before the user has typed anything, and two users edit the same record. Both are what a report or a dynpro did, and both look right in a local run or a unit test - the transpiled backend is one process, which keeps a static attribute. Each mention is placed in the roundtrip it runs in: the init, navigated or event branch around it, followed from a private or protected method to its callers. Reported is a read in an event where nothing that could fill the attribute runs in that event. Not reported: a buffer filled where it is read (`IF gt_buffer IS INITIAL. SELECT …`), an attribute the class also fills before the dispatch, in a constructor or in a public method, a read in the init or navigated branch (it can run behind another app\'s event within one request), a lock released in the event that took it, a class that calls `set_session_stateful( )`, and one that inherits. A session another app made stateful is not seen.',
  example: `CLASS zcl_order DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
  PRIVATE SECTION.
    CLASS-DATA gs_order TYPE zorder.
ENDCLASS.

CLASS zcl_order IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    IF client->check_on_init( ).
      SELECT SINGLE * FROM zorder INTO @gs_order.
    ELSEIF client->check_on_event( \`SAVE\` ).
      UPDATE zorder FROM @gs_order.   " initial: a new session
    ENDIF.
  ENDMETHOD.
ENDCLASS.`,
  remedy: `PUBLIC SECTION.
  DATA gs_order TYPE zorder.   " the instance is what the draft keeps
" a lock: ENQUEUE, compare the time stamp, write and DEQUEUE in the SAVE event`,
});
