" An abstract middle class whose render( ) hands the page to an ABSTRACT
" hook: a subclass that does not implement it has no complete view.
CLASS zcl_fx_iv_frame DEFINITION PUBLIC ABSTRACT INHERITING FROM zcl_fx_iv_base CREATE PUBLIC.

  PROTECTED SECTION.
    METHODS render REDEFINITION.
    METHODS add_footer ABSTRACT
      IMPORTING
        page TYPE REF TO z2ui5_cl_ui5_view_builder.

ENDCLASS.


CLASS zcl_fx_iv_frame IMPLEMENTATION.

  METHOD render.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).

    DATA(page) = view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`

        )->ele( `Page`
            )->a( n = `title` v = client->_bind( mv_title ) ).

    add_footer( page ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
