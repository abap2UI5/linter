CLASS zcl_binding_options DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES:
      BEGIN OF ty_row,
        name   TYPE string,
        region TYPE string,
      END OF ty_row.
    DATA mt_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA price TYPE string.
    DATA quantity TYPE i.
    DATA valid_on TYPE string.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_binding_options IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Options of a binding info`

                  " ---- filter operators: an ABAP one, one in lower case inside a multi-filter, none at all
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', filters: [\{ path: 'NAME', operator: 'CP', value1: 'A*' \}] \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', filters: \{ and: true, filters: [\{ path: 'NAME', operator: 'eq', value1: 'A' \}, \{ path: 'REGION', value1: 'EU' \}] \} \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(

                  " ---- options nobody reads: in a sorter, in a filter, in the binding info itself
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', sorter: \{ path: 'NAME', desc: true \}, filters: \{ path: 'NAME', operator: 'EQ', value: 'A' \} \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', sorters: \{ path: 'NAME' \}, group: true \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(

                  " ---- options of a type: a constraint misspelt, one the type has not, a format option, no type at all
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ path: '{ client->_bind_path( price ) }', type: 'sap.ui.model.type.String', constraints: \{ maxlength: 10 \} \}|
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ path: '{ client->_bind_path( quantity ) }', type: 'sap.ui.model.type.Integer', constraints: \{ max: 100 \} \}|
                  )->tag( `Text`
                      )->a( n = `text`   v = |Valid on \{ path: '{ client->_bind_path( valid_on ) }', type: 'sap.ui.model.type.Date', formatOptions: \{ stile: 'long', source: \{ pattern: 'yyyy-MM-dd' \} \} \}|
                  )->tag( `Text`
                      )->a( n = `text`   v = |\{ path: '{ client->_bind_path( quantity ) }', formatOptions: \{ decimals: 2 \} \}|

                  " ---- all of it read by UI5: not reported
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', templateShareable: false, sorter: \{ path: 'NAME', descending: true, group: true \}, filters: [\{ path: 'NAME', operator: 'StartsWith', value1: 'A' \}] \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(
                  )->tag( `Input`
                      )->a( n = `value`  v = |\{ path: '{ client->_bind_path( price ) }', type: 'sap.ui.model.type.String', constraints: \{ maxLength: 10, search: '^[A-Z]+$' \} \}|
                  )->tag( `Text`
                      )->a( n = `text`   v = |\{ path: '{ client->_bind_path( quantity ) }', type: 'sap.ui.model.type.Float', formatOptions: \{ minFractionDigits: 2, groupingEnabled: false \} \}| ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
