CLASS zcl_non_table_aggregation DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_row,
             id   TYPE i,
             name TYPE string,
             subs TYPE string_table,
             tags TYPE STANDARD TABLE OF string WITH EMPTY KEY,
           END OF ty_row.
    TYPES ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    TYPES ty_foreign TYPE zcl_other=>ty_t_rows.
    TYPES ty_name TYPE string.
    TYPES: BEGIN OF ty_node,
             text  TYPE string,
             nodes TYPE ty_rows,
           END OF ty_node.
    TYPES: BEGIN OF ty_mixed,
             text  TYPE string,
             other TYPE zcl_other=>ty_whatever,
           END OF ty_mixed.
    DATA mt_rows TYPE ty_rows.
    DATA mt_alias TYPE ty_foreign.
    DATA mt_range TYPE RANGE OF i.
    DATA mr_data TYPE REF TO data.
    DATA mt_ddic TYPE bapiret2_t.
    DATA mt_strings TYPE string_table.
    DATA ms_tree TYPE ty_node.
    DATA ms_mixed TYPE ty_mixed.
    DATA mv_json TYPE string.
    DATA mv_named TYPE ty_name.
    DATA mv_tip TYPE string.
    DATA mv_count TYPE i.
    DATA: BEGIN OF ms_flat,
            id   TYPE i,
            name TYPE string,
          END OF ms_flat.
    DATA mt_sorted TYPE SORTED TABLE OF ty_row WITH UNIQUE KEY id.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_non_table_aggregation IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`
              )->ele( `Page`
                  )->a( n = `title`  v = `Probe`

                  " ---- a single value and a flat structure: reported
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mv_tip )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{NAME}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mv_count )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{NAME}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( ms_flat )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{NAME}`
                      )->end(
                  )->end(

                  " ---- a table, or something the source does not show: not reported
                  )->ele( `List`
                      )->a( n = `items`    v = client->_bind( mt_alias )
                      )->a( n = `tooltip`  v = client->_bind( mv_tip )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{NAME}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mt_range )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{LOW}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mt_ddic )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{MESSAGE}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mt_strings )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{}`
                      )->end(
                  )->end(
                  )->ele( `Tree`
                      )->a( n = `items`  v = client->_bind( ms_tree )
                      )->ele( `items`
                          )->tag( `StandardTreeItem`
                              )->a( n = `title`  v = `{TEXT}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( ms_mixed )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{TEXT}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( val = mv_json json = abap_true )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{TEXT}`
                      )->end(
                  )->end(

                  " ---- a scalar behind a type name, and a scalar field of the row: reported
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mv_named )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{TEXT}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mt_sorted )
                      )->ele( `items`
                          )->ele( `CustomListItem`
                              )->ele( `List`
                                  )->a( n = `items`  v = `{SUBS}`
                                  )->ele( `items`
                                      )->tag( `StandardListItem`
                                          )->a( n = `title`  v = `{}`
                                  )->end(
                              )->end(
                              )->ele( `List`
                                  )->a( n = `items`  v = `{path: 'NAME', templateShareable: false}`
                                  )->ele( `items`
                                      )->tag( `StandardListItem`
                                          )->a( n = `title`  v = `{}`
                                  )->end(
                              )->end(
                              )->ele( `List`
                                  )->a( n = `items`  v = `{TAGS}`
                                  )->ele( `items`
                                      )->tag( `StandardListItem`
                                          )->a( n = `title`  v = `{}` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
