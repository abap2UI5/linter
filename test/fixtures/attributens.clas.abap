CLASS zcl_attribute_namespace DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA price TYPE string.

  PROTECTED SECTION.
    METHODS get_key RETURNING VALUE(result) TYPE string.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_attribute_namespace IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Prefixes of attributes`

                  " ---- a prefix nothing declares: reported
                  )->tag( `Input`
                      )->a( n = `core:require`  v = `{ Str: 'sap/ui/model/type/String' }`
                      )->a( n = `value`         v = |\{ path: '{ client->_bind_path( price ) }', type: 'Str' \}|
                  )->tag( `Text`
                      )->a( n = `app:key`   v = get_key( )
                      )->a( n = `app:kind`  v = `A`
                      )->a( n = `text`      v = `two attributes of one prefix`

                  " ---- declared on the element itself, or reserved by XML: not reported
                  )->tag( `Text`
                      )->a( n = `xmlns:data`  v = `http://schemas.sap.com/sapui5/extension/sap.ui.core.CustomData/1`
                      )->a( n = `data:key`    v = `A`
                      )->a( n = `xml:lang`    v = `en`
                      )->a( n = `text`        v = `declared here` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

  METHOD get_key.
    result = condense( price ).
  ENDMETHOD.

ENDCLASS.
