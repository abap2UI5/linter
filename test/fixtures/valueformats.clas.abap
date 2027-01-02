CLASS zcl_value_formats DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA day TYPE d.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_value_formats IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`          v = `sap.m`
              )->a( n = `xmlns:mvc`      v = `sap.ui.core.mvc`
              )->a( n = `xmlns:core`     v = `sap.ui.core`
              )->a( n = `xmlns:l`        v = `sap.ui.layout`
              )->a( n = `core:require`   v = `{ Formatter: 'z2ui5/model/formatter' }`

              )->ele( `Page`
                  )->a( n = `title`  v = `Literals with a format`

                  " ---- refused by UI5, the whole view with them
                  )->tag( n = `Grid` ns = `l`
                      )->a( n = `defaultSpan`  v = `S12 M6 L3`
                  )->tag( `Table`
                      )->a( n = `sticky`  v = `HeaderToolbar, ColumnHeaders`
                  )->tag( `DatePicker`
                      )->a( n = `dateValue`  v = `2027-01-02`

                  " ---- accepted
                  )->tag( n = `Grid` ns = `l`
                      )->a( n = `defaultSpan`  v = `L3 M6 S12`
                  )->tag( `Table`
                      )->a( n = `sticky`  v = `HeaderToolbar,ColumnHeaders`
                  )->tag( `DatePicker`
                      )->a( n = `value`        v = client->_bind( day )
                      )->a( n = `valueFormat`  v = `yyyyMMdd`
                      )->a( n = `minDate`      v = |\{ path: '{ client->_bind_path( day ) }', formatter: 'Formatter.DateAbapDateToDateObject' \}|

                  " ---- the column format, one of each
                  )->ele( `Table`
                      )->ele( `columns`
                          )->tag( `Column`
                              )->a( n = `minScreenWidth`  v = `600`
                          )->tag( `Column`
                              )->a( n = `minScreenWidth`  v = `tablet` ).

      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.
ENDCLASS.
