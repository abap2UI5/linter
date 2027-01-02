CLASS zcl_names_by_name DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES:
      BEGIN OF ty_s_row,
        name TYPE string,
      END OF ty_s_row.
    DATA t_row TYPE STANDARD TABLE OF ty_s_row WITH EMPTY KEY.

  PROTECTED SECTION.
    CONSTANTS c_form TYPE string VALUE `form`.
    CONSTANTS c_simple_form TYPE string VALUE `SimpleForm`.
    CONSTANTS c_columns TYPE string VALUE `columns`.
    CONSTANTS c_text TYPE string VALUE `Text`.

    METHODS add
      IMPORTING
        io_parent     TYPE REF TO z2ui5_cl_ui5_view_builder
        iv_n          TYPE string
        iv_ns         TYPE string OPTIONAL
      RETURNING
        VALUE(result) TYPE REF TO z2ui5_cl_ui5_view_builder.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_names_by_name IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
      DATA(page) = view->ele( n = `View` ns = `mvc`
          )->a( n = `xmlns`       v = `sap.m`
          )->a( n = `xmlns:mvc`   v = `sap.ui.core.mvc`
          )->a( n = `xmlns:form`  v = `sap.ui.layout.form`
          )->a( n = `xmlns:core`  v = `sap.ui.core`
          )->ele( `Page` ).

      " ---- a namespace from a constant, a local, a template, a concatenation
      page->ele( n = `SimpleForm` ns = c_form
          )->a( n = `editable`  b = abap_true ).
      page->ele( n = c_simple_form ns = `fo` && `rm`
          )->a( n = `editable`  b = abap_true ).
      page->tag( n = `Icon` ns = |core|
          )->a( n = `src`  v = `sap-icon://add`
          )->a( n = `alt`  v = `Add` ).

      " ---- a generic helper: one call names the library, the other leaves it out
      add( io_parent = page
           iv_n      = `SimpleForm`
           iv_ns     = `form`
          )->a( n = `editable`  b = abap_true ).
      add( io_parent = page
           iv_n      = `VBox`
          )->a( n = `width`  v = `100%` ).

      " ---- a name without `n =`: an aggregation and a control
      DATA(table) = page->ele( `Table`
          )->a( n = `items`  v = client->_bind( t_row ) ).
      table->ele( c_columns )->ele( `Column` )->tag( c_text
          )->a( n = `text`  v = `Name` ).
      table->ele( `items` )->ele( `ColumnListItem` )->ele( `cells` )->tag( `Te` && `xt`
          )->a( n = `text`  v = `{NAME}` ).

      " ---- and now that they are read, what is wrong on them is seen
      page->tag( c_text )->a( n = `txet`  v = `a` ).
      page->ele( n = `SimpleForm` ns = c_form )->a( n = `editabel`  b = abap_true ).

      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

  METHOD add.
    result = io_parent->ele( n = iv_n ns = iv_ns ).
  ENDMETHOD.

ENDCLASS.
