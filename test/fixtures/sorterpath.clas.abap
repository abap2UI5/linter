CLASS zcl_sorter_path DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_row,
             id     TYPE i,
             name   TYPE string,
             region TYPE string,
           END OF ty_row.
    TYPES ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA mt_rows TYPE ty_rows.
    DATA mt_ddic TYPE STANDARD TABLE OF zsome_ddic_row WITH EMPTY KEY.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_sorter_path IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Sorters and filters`

                  " ---- a sorter on a field the row does not have: the original's camelCase
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', sorter: \{ path: 'Name' \} \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(

                  " ---- a list of sorters and a filter, each with a field that is not there
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', sorter: [\{ path: 'REGION', group: true \}, \{ path: 'CITY' \}], filters: [\{ path: 'STATUS', operator: 'EQ', value1: 'A' \}] \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(

                  " ---- a multi-filter: the nested ones are read too
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', filters: [\{ filters: [\{ path: 'ID', operator: 'GT', value1: 1 \}, \{ path: 'KIND', operator: 'EQ', value1: 'x' \}], and: true \}] \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(

                  " ---- fields the row has, and a row this source does not show: not reported
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_rows ) }', sorter: \{ path: 'NAME', descending: true \}, filters: [\{ path: 'REGION', operator: 'EQ', value1: 'EU' \}] \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{NAME}`
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = |\{ path: '{ client->_bind_path( mt_ddic ) }', sorter: \{ path: 'ANYTHING' \} \}|
                      )->tag( `StandardListItem`
                          )->a( n = `title`  v = `{ANYTHING}` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
