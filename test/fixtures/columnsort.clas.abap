CLASS zcl_column_sort DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.

    TYPES:
      BEGIN OF ty_row,
        name   TYPE string,
        amount TYPE i,
      END OF ty_row.
    DATA mt_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA mt_ddic TYPE STANDARD TABLE OF scarr WITH EMPTY KEY.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_column_sort IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`
              )->a( n = `xmlns:t`    v = `sap.ui.table`

              )->ele( `Page`
                  )->a( n = `title`  v = `Columns that sort and filter`

                  )->ele( n = `Table` ns = `t`
                      )->a( n = `rows`  v = client->_bind( mt_rows )
                      )->ele( n = `columns` ns = `t`

                          " ---- the original's camelCase, and a field nobody declares: reported
                          )->ele( n = `Column` ns = `t`
                              )->a( n = `sortProperty`    v = `Name`
                              )->a( n = `filterProperty`  v = `Name`
                              )->tag( `Label`
                                  )->a( n = `text`  v = `Name`
                              )->ele( n = `template` ns = `t`
                                  )->tag( `Text`
                                      )->a( n = `text`  v = `{NAME}`
                              )->end(
                          )->end(
                          )->ele( n = `Column` ns = `t`
                              )->a( n = `sortProperty`  v = `CURRENCY`
                          )->end(

                          " ---- a field of the row: not reported
                          )->ele( n = `Column` ns = `t`
                              )->a( n = `sortProperty`    v = `AMOUNT`
                              )->a( n = `filterProperty`  v = `AMOUNT`
                          )->end(
                      )->end(
                  )->end(

                  " ---- the backend sorts, so the name is the backend's; its filter is not wired
                  )->ele( n = `Table` ns = `t`
                      )->a( n = `rows`  v = client->_bind( mt_rows )
                      )->a( n = `sort`  v = client->_event( val = `SORT` arg = `${$parameters>/column/sortProperty}` )
                      )->ele( n = `columns` ns = `t`
                          )->ele( n = `Column` ns = `t`
                              )->a( n = `sortProperty`    v = `ORDER_BY_NAME`
                              )->a( n = `filterProperty`  v = `FILTER_BY_NAME`
                          )->end(
                      )->end(
                  )->end(

                  " ---- a row whose shape the class does not show
                  )->ele( n = `Table` ns = `t`
                      )->a( n = `rows`  v = client->_bind( mt_ddic )
                      )->ele( n = `columns` ns = `t`
                          )->ele( n = `Column` ns = `t`
                              )->a( n = `sortProperty`  v = `Carrid` ).
      client->view_display( view->stringify( ) ).
    ELSEIF client->check_on_event( `SORT` ).
      SORT mt_rows BY name.
    ENDIF.

  ENDMETHOD.

ENDCLASS.
