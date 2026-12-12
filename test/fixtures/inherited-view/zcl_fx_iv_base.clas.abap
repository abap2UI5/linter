" The base of an in-house app framework: main( ) dispatches, render( )
" builds the view on me-> attributes and hands the page to two hooks a
" concrete app may redefine. The concrete apps build nothing themselves.
CLASS zcl_fx_iv_base DEFINITION PUBLIC ABSTRACT CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mv_title TYPE string.
    DATA mv_state TYPE string.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.

    METHODS init.
    METHODS render.
    METHODS on_event.
    METHODS add_content
      IMPORTING
        content TYPE REF TO z2ui5_cl_ui5_view_builder.

ENDCLASS.


CLASS zcl_fx_iv_base IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_init( ).
      init( ).
      render( ).
    ELSEIF client->check_on_navigated( ).
      render( ).
    ENDIF.
    on_event( ).

  ENDMETHOD.


  METHOD init.

    mv_state = `None`.

  ENDMETHOD.


  METHOD render.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).

    DATA(page) = view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`

        )->ele( `Page`
            )->a( n = `title` v = client->_bind( mv_title ) ).

    DATA(content) = page->ele( `content` ).
    add_content( content ).

    page->ele( `footer`
        )->ele( `Toolbar`
            )->ele( `Button`
                )->a( n = `text`  v = `Save`
                )->a( n = `press` v = client->_event( `SAVE` ) ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.


  METHOD on_event.
  ENDMETHOD.


  METHOD add_content.

    content->ele( `ObjectStatus`
        )->a( n = `text`  v = `Status`
        )->a( n = `state` v = client->_bind( mv_state ) ).

  ENDMETHOD.

ENDCLASS.
