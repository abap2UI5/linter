CLASS zcl_fixture_handlearms DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mv_text TYPE string.
  PROTECTED SECTION.
    DATA target TYPE string.
    DATA kind   TYPE string.
    DATA client TYPE REF TO z2ui5_if_client.
    METHODS link_press RETURNING VALUE(result) TYPE string.
    METHODS header IMPORTING page TYPE REF TO z2ui5_cl_ui5_view_builder.
    METHODS single IMPORTING page TYPE REF TO z2ui5_cl_ui5_view_builder.
ENDCLASS.

CLASS zcl_fixture_handlearms IMPLEMENTATION.
  METHOD link_press.
    result = `.eB(['LINK'])`.
  ENDMETHOD.

  METHOD header.

    DATA press TYPE string.

    " a hint - decided per arm, written once: correct code the linter cannot read
    IF target IS NOT INITIAL.
      press = client->_event( `NAV_APP` ).
    ELSEIF kind IS INITIAL.
      press = link_press( ).
    ELSE.
      press = client->_event( `INSTALL` ).
    ENDIF.

    page->tag( n = `Icon` ns = `core` )->a( n = `src` v = `sap-icon://home` ).
    IF press IS NOT INITIAL.
      page->a( n = `press` v = press ).
    ENDIF.

  ENDMETHOD.

  METHOD single.

    DATA value TYPE string.

    " a warning - one arm, no other: the call belongs at the control
    IF target IS NOT INITIAL.
      value = client->_bind( mv_text ).
    ENDIF.

    page->tag( `Input` ).
    IF value IS NOT INITIAL.
      page->a( n = `value` v = value ).
    ENDIF.

  ENDMETHOD.

  METHOD z2ui5_if_app~main.

    IF client->check_on_event( `NAV_APP` ) OR client->check_on_event( `INSTALL` ).
      RETURN.
    ENDIF.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    DATA(page) = view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`      v = `sap.m`
        )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`
        )->a( n = `xmlns:core` v = `sap.ui.core`
        )->ele( `Page` ).
    header( page ).
    single( page ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.
ENDCLASS.
