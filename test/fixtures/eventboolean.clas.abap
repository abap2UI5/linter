CLASS zcl_fixture_eventboolean DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA state TYPE string.
    DATA name  TYPE string.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.

    METHODS view_display.
    METHODS on_event.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_fixture_eventboolean IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_init( ).
      view_display( ).
      RETURN.
    ENDIF.
    on_event( ).

  ENDMETHOD.


  METHOD on_event.

    CASE client->get_event( ).

      WHEN `TOGGLE`.
        state = COND #( WHEN client->get_event_arg( 2 ) = `true` THEN `Folded` ELSE `Opened` ).
        IF 'FALSE' = client->get_event_arg( 2 ).
          state = `Opened`.
        ENDIF.
        IF client->get_event_arg( 2 ) = abap_true.
          state = `Folded`.
        ENDIF.
        IF client->get_event_arg( ) = `true`.
          state = `Unknown`.
        ENDIF.

      WHEN `EXPAND`.
        IF client->get_event_arg( ) <> |false|.
          state = `Expanded`.
        ENDIF.

      WHEN `LIVE`.
        IF client->get_event_arg( ) = `true`.
          name = `typed true`.
        ENDIF.

    ENDCASE.

  ENDMETHOD.


  METHOD view_display.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).

    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`

        )->ele( `Page`
            )->a( n = `title` v = client->_bind( state )

            )->ele( `content`
                )->tag( `Panel`
                    )->a( n = `expandable` v = `true`
                    )->a( n = `expand`     v = client->_event( val   = `TOGGLE`
                                                               t_arg = VALUE #( ( `${$source>/id}` ) ( `${$parameters>/expand}` ) ) )
                )->tag( `Panel`
                    )->a( n = `expandable` v = `true`
                    )->a( n = `expand`     v = client->_event( val = `EXPAND` arg = `${$parameters>/expand}` )
                )->tag( `Input`
                    )->a( n = `value`      v = client->_bind( name )
                    )->a( n = `liveChange` v = client->_event( val = `LIVE` arg = `${$parameters>/value}` )

            )->end(
        )->end( ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
