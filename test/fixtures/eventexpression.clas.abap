CLASS zcl_event_expression DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA name TYPE string.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_event_expression IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Event argument expressions`

                  " ---- UI5 cannot evaluate these: reported
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val = `NAME` arg = `${$parameters>/value} ?? ''` )
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val = `NAME` arg = `$source.getValue()` )
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val   = `NAME`
                                                              t_arg = VALUE #( ( `$parameters>/value` )
                                                                               ( `$event>sId` ) ) )
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val = `NAME` arg = `${$parameters>/value} ? ` &&
                                                                                 `JSON.stringify( $event.getParameters() ) : ''` )
                  )->tag( `Button`
                      )->a( n = `text`   v = `Copy`
                      )->a( n = `press`  v = client->follow_up_action( val   = client->cs_event-clipboard_copy
                                                                       t_arg = VALUE #( ( `$source>/text` ) ) )

                  " ---- what UI5 does evaluate: not reported
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val = `NAME` arg = `${$parameters>/value} === '$source>/x' ? 'a?.b' : ''` )
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val = `NAME` arg = `$event.getSource().getValue().toUpperCase()` )
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val = `NAME` arg = `$controller.slotValue( 'POPUP', 'myId', 'getValue' )` )
                  )->tag( `Input`
                      )->a( n = `value`   v = client->_bind( name )
                      )->a( n = `change`  v = client->_event( val    = `NAME`
                                                              arg    = `$source.getValue()`
                                                              s_ctrl = VALUE #( check_arg_literal = abap_true ) ) ).
      client->view_display( view->stringify( ) ).
    ELSEIF client->check_on_event( `NAME` ).
      name = client->get_event_arg( ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
