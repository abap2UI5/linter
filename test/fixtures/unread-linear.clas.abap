* Unread notes, one of each kind, and where each is placed: a template
* piece, a value, an attribute call with no name, an element whose name does
* not resolve (test/review/unread-positions.mjs).
CLASS zcl_fixture_unread_linear DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA items TYPE string_table.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.
    METHODS view_display.
    METHODS get_text RETURNING VALUE(result) TYPE string.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_fixture_unread_linear IMPLEMENTATION.

  METHOD z2ui5_if_app~main.
    me->client = client.
    IF client->check_on_init( ).
      view_display( ).
    ENDIF.
  ENDMETHOD.


  METHOD get_text.
    result = `x`.
  ENDMETHOD.


  METHOD view_display.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).

    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( `Page`
            )->a( n = `title` t = |Count { lines( items ) }|
            )->ele( `content`
                )->tag( `Text`
                    )->a( n = `text` v = get_text( )
                )->tag( `Text`
                    )->a( v = `orphan`
                )->ele( n = get_text( )
                )->end(
            )->end(
        )->end( ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
