CLASS zcl_fx_vh_lost DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    " builds a view and hands out only its title: the view goes nowhere
    CLASS-METHODS page
      RETURNING VALUE(result) TYPE string.
ENDCLASS.

CLASS zcl_fx_vh_lost IMPLEMENTATION.
  METHOD page.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( `Page`
            )->a( n = `title` v = `Lost` ).
    result = `Lost`.

  ENDMETHOD.
ENDCLASS.
