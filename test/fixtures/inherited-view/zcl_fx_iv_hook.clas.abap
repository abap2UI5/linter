" A concrete app that redefines the hook render( ) hands the page to, keeps
" the inherited part through super->, and adds a control of its own - with
" a property the control does not have, reported here, where it is written.
CLASS zcl_fx_iv_hook DEFINITION PUBLIC INHERITING FROM zcl_fx_iv_base CREATE PUBLIC.

  PUBLIC SECTION.
    DATA mv_note TYPE string.

  PROTECTED SECTION.
    METHODS init REDEFINITION.
    METHODS on_event REDEFINITION.
    METHODS add_content REDEFINITION.

ENDCLASS.


CLASS zcl_fx_iv_hook IMPLEMENTATION.

  METHOD init.

    super->init( ).
    mv_title = `Notes`.
    mv_note = `none yet`.

  ENDMETHOD.


  METHOD on_event.

    CASE client->get_event( ).
      WHEN `SAVE`.
        client->message_toast_display( mv_note ).
    ENDCASE.

  ENDMETHOD.


  METHOD add_content.

    super->add_content( content ).
    content->ele( `Text`
        )->a( n = `text`     v = client->_bind( mv_note )
        )->a( n = `wrapText` v = `true` ).
    " the enum is seeded in the base's init( ), which this init( ) calls
    " through super-> - so it is given on the first display
    content->ele( `ObjectNumber`
        )->a( n = `number` v = `1`
        )->a( n = `state`  v = client->_bind( mv_state ) ).

  ENDMETHOD.

ENDCLASS.
