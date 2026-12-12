CLASS zcl_aggregationattr DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_row,
             name TYPE string,
           END OF ty_row.
    DATA mt_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA mv_tip TYPE string.
ENDCLASS.

CLASS zcl_aggregationattr IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    DATA(lv_text) = get_text( ).
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->a( n = `xmlns:f` v = `sap.ui.layout.form` )->a( n = `xmlns:table` v = `sap.ui.table`
        )->ele( `Page`
            )->ele( `Table`
                )->a( n = `items` v = client->_bind( mt_rows )
                )->ele( `columns`
                    )->ele( `Column`
                        )->a( n = `header` v = `Name`
                    )->end(
                    )->ele( `Column`
                        )->a( n = `footer` v = `{/MV_TIP}`
                    )->end(
                    )->ele( `Column`
                        )->a( n = `header` v = lv_text
                    )->end(
                )->end(
                )->ele( `items`
                    )->ele( `ColumnListItem`
                        )->tag( `Text`
                            )->a( n = `text` v = `{NAME}`
                    )->end(
                )->end(
            )->end(
            )->tag( `List`
                )->a( n = `items` v = `Rows`
            )->tag( `Button`
                )->a( n = `text` v = `ok`
                )->a( n = `tooltip` v = `a tooltip`
            )->tag( `Button`
                )->a( n = `text` v = `ok`
                )->a( n = `tooltip` v = client->_bind( mv_tip )
            )->ele( n = `SimpleForm` ns = `f`
                )->a( n = `title` v = `A form`
                )->tag( `Label`
                    )->a( n = `text` v = `x`
            )->end(
            )->ele( n = `Table` ns = `table`
                )->a( n = `rows` v = client->_bind( mt_rows )
                )->ele( n = `columns` ns = `table`
                    )->ele( n = `Column` ns = `table`
                        )->a( n = `label` v = `Name`
                        )->a( n = `template` v = `NAME`
                    )->end(
                )->end(
            )->end(
            )->tag( `List`
                )->a( n = `items` v = `{= ${/MT_ROWS} }`
        )->end( ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
