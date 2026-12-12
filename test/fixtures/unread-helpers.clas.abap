* Unread notes inside helpers: an inlined one-statement helper places its
* note at the call, a replayed one inside its body
* (test/review/unread-positions.mjs).
CLASS zcl_fixture_unread_helpers DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.
    METHODS view_display.
    METHODS get_text RETURNING VALUE(result) TYPE string.
    METHODS add_text
      IMPORTING io            TYPE REF TO z2ui5_cl_ui5_view_builder
      RETURNING VALUE(result) TYPE REF TO z2ui5_cl_ui5_view_builder.
    METHODS add_title
      IMPORTING io TYPE REF TO z2ui5_cl_ui5_view_builder.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_fixture_unread_helpers IMPLEMENTATION.

  METHOD z2ui5_if_app~main.
    me->client = client.
    IF client->check_on_navigated( ).
      view_display( ).
    ENDIF.
  ENDMETHOD.


  METHOD get_text.
    result = `x`.
  ENDMETHOD.


  METHOD add_text.
    result = io->tag( `Text` )->a( n = `text` v = get_text( ) ).
  ENDMETHOD.


  METHOD add_title.
    io->tag( `Title` )->a( n = `text` v = get_text( ) ).
  ENDMETHOD.


  METHOD view_display.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    DATA(content) = view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( `Page`
            )->ele( `content` ).
    add_text( io = content ).
    add_title( io = content ).
    client->view_display( view->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
