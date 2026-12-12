" A concrete app that redefines render( ) itself and builds its own view:
" read as it always was, nothing of the base's render( ) is replayed.
CLASS zcl_fx_iv_own DEFINITION PUBLIC INHERITING FROM zcl_fx_iv_base CREATE PUBLIC.

  PROTECTED SECTION.
    METHODS render REDEFINITION.

ENDCLASS.


CLASS zcl_fx_iv_own IMPLEMENTATION.

  METHOD render.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).

    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`

        )->ele( `Page`
            )->a( n = `title` v = `Own` ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
