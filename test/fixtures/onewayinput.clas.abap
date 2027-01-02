CLASS zcl_one_way_input DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA status TYPE string.
    DATA price TYPE string.
    DATA unit TYPE string.
    DATA active TYPE abap_bool.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_one_way_input IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `One-way bindings on inputs`

                  " ---- the forms UI5 reads one way only: reported
                  )->tag( `CheckBox`
                      )->a( n = `selected`  v = |\{= ${ client->_bind( status ) } === 'X' \}|
                  )->tag( `Input`
                      )->a( n = `value`  v = |EUR { client->_bind( price ) }|
                  )->tag( `Input`
                      )->a( n = `value`  v = |{ client->_bind( price ) } { client->_bind( unit ) }|
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ path: '{ client->_bind_path( price ) }', formatter: 'z2ui5.Util.trim' \}|

                  " ---- two-way, switched off, or carried by something else: not reported
                  )->tag( `CheckBox`
                      )->a( n = `selected`  v = client->_bind( active )
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ path: '{ client->_bind_path( price ) }', type: 'sap.ui.model.type.String' \}|
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ parts: ['{ client->_bind_path( price ) }', '{ client->_bind_path( unit ) }'] \}|
                  )->tag( `Input`
                      )->a( n = `value`     v = |EUR { client->_bind( price ) }|
                      )->a( n = `editable`  v = `false`
                  )->tag( `Input`
                      )->a( n = `value`   v = |EUR { client->_bind( price ) }|
                      )->a( n = `change`  v = client->_event( val = `PRICE` arg = `${$parameters>/value}` )
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ path: '{ client->_bind_path( price ) }', mode: 'OneWay' \}|
                  )->tag( `Text`
                      )->a( n = `text`  v = |EUR { client->_bind( price ) }| ).
      client->view_display( view->stringify( ) ).
    ELSEIF client->check_on_event( `PRICE` ).
      price = client->get_event_arg( ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
