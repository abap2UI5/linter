CLASS zcl_fx_vh_views DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    " hands the builder handle straight to its caller
    CLASS-METHODS page
      IMPORTING title         TYPE string
      RETURNING VALUE(result) TYPE REF TO z2ui5_cl_ui5_view_builder.
    " hands it out through a local, as an EXPORTING parameter
    CLASS-METHODS details
      EXPORTING view TYPE REF TO z2ui5_cl_ui5_view_builder.
ENDCLASS.

CLASS zcl_fx_vh_views IMPLEMENTATION.
  METHOD page.

    result = z2ui5_cl_ui5_view_builder=>factory( ).
    result->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( `Page`
            )->a( n = `title` t = title ).

  ENDMETHOD.

  METHOD details.

    DATA(builder) = z2ui5_cl_ui5_view_builder=>factory( ).
    builder->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( `Page`
            )->a( n = `title` v = `Details` ).
    view = builder.

  ENDMETHOD.
ENDCLASS.
