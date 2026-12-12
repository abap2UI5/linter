" Inherits zcl_fx_iv_frame and leaves its abstract hook unimplemented: the
" view is not decidable, so the class keeps the verdict of an app without one.
CLASS zcl_fx_iv_frameless DEFINITION PUBLIC ABSTRACT INHERITING FROM zcl_fx_iv_frame CREATE PUBLIC.

  PROTECTED SECTION.
    METHODS on_event REDEFINITION.

ENDCLASS.


CLASS zcl_fx_iv_frameless IMPLEMENTATION.

  METHOD on_event.

    CASE client->get_event( ).
      WHEN `SAVE`.
        client->message_toast_display( `saved` ).
    ENDCASE.

  ENDMETHOD.

ENDCLASS.
