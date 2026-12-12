" A concrete app that only seeds an inherited attribute and handles the
" event the inherited view raises: it displays zcl_fx_iv_base's render( ).
CLASS zcl_fx_iv_plain DEFINITION PUBLIC INHERITING FROM zcl_fx_iv_base CREATE PUBLIC.

  PUBLIC SECTION.
    METHODS constructor.

  PROTECTED SECTION.
    METHODS on_event REDEFINITION.

ENDCLASS.


CLASS zcl_fx_iv_plain IMPLEMENTATION.

  METHOD constructor.

    super->constructor( ).
    mv_title = `Orders`.

  ENDMETHOD.


  METHOD on_event.

    CASE client->get_event( ).
      WHEN `SAVE`.
        client->message_toast_display( `saved` ).
    ENDCASE.

  ENDMETHOD.

ENDCLASS.
