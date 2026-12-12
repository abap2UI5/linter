CLASS zcl_fixture_eventparamread DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
ENDCLASS.

CLASS zcl_fixture_eventparamread IMPLEMENTATION.
  METHOD z2ui5_if_app~main.

    IF client->check_on_event( `ITEM` ) OR client->check_on_event( `SEARCH` ).
      client->message_toast_display( client->get_event_arg( ) ).
      RETURN.
    ENDIF.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->a( n = `xmlns:tnt` v = `sap.tnt`

        )->ele( `Page`

            " one finding - four parameters @since 1.137, read in one call
            )->ele( n = `NavigationList` ns = `tnt`
                )->tag( n = `NavigationListItem` ns = `tnt`
                    )->a( n = `text`  v = `Home`
                    )->a( n = `press` v = client->_event( val   = `ITEM`
                                                          t_arg = VALUE #( ( `${$parameters>/item}` )
                                                                           ( `${$parameters>/ctrlKey}` )
                                                                           ( `${$parameters>/shiftKey}` )
                                                                           ( `${$parameters>/altKey}` )
                                                                           ( `${$parameters>/metaKey}` ) ) )
            )->end(

            " one finding - one parameter, the sentence it always had
            )->tag( `SearchField`
                )->a( n = `search` v = client->_event( val   = `SEARCH`
                                                       t_arg = VALUE #( ( `${$parameters>/query}` )
                                                                        ( `${$parameters>/searchButtonPressed}` ) ) )

            " none - every parameter read is within the floor
            )->tag( `SearchField`
                )->a( n = `search` v = client->_event( val = `SEARCH`
                                                       arg = `${$parameters>/query}` )

        )->end(
    )->end( ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.
ENDCLASS.
