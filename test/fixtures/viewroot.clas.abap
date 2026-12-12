CLASS zcl_viewroot DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
  PROTECTED SECTION.
    METHODS migrated.
    METHODS default_ns.
    METHODS nested.
    METHODS bare_popup.
    METHODS fine_popup.
    METHODS fine_views.
ENDCLASS.

CLASS zcl_viewroot IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    migrated( ).
  ENDMETHOD.

  METHOD migrated.
    " migrated from the frozen builder, which wrote the root itself
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` )->a( n = `titel` v = `x` )->ele( `Button` )->a( n = `valeu` v = `x` ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.

  METHOD default_ns.
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( `Page`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `title` v = `x`
        )->tag( `Button`
            )->a( n = `text` v = `x` ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.

  METHOD nested.
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `Table` ns = `m`
        )->a( n = `xmlns:m` v = `sap.m` ).
    client->nest_view_display( val = view->stringify( ) id = `host` method_insert = `addContent` method_destroy = `removeAllContent` ).
  ENDMETHOD.

  METHOD bare_popup.
    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory( ).
    popup->ele( `Dialog`
        )->a( n = `title` v = `x` ).
    client->popup_display( popup->stringify( ) ).
  ENDMETHOD.

  METHOD fine_popup.
    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory( ).
    popup->ele( `Dialog`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `title` v = `x` ).
    client->popup_display( popup->stringify( ) ).
  ENDMETHOD.

  METHOD fine_views.
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( `View`
        )->a( n = `xmlns` v = `sap.ui.core.mvc`
        )->a( n = `xmlns:m` v = `sap.m`
        )->tag( n = `Text` ns = `m` ).
    client->view_display( view->stringify( ) ).
    DATA(view2) = z2ui5_cl_ui5_view_builder=>factory( ).
    view2->ele( `mvc:XMLView`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->a( n = `xmlns` v = `sap.m`
        )->tag( `Text` ).
    client->view_display( view2->stringify( ) ).
    DATA(view3) = z2ui5_cl_ui5_view_builder=>factory( ).
    view3->ele( n = `View` ns = `x`
        )->a( n = `xmlns:x` v = get_namespace( )
        )->a( n = `xmlns` v = `sap.m`
        )->tag( `Text` ).
    client->view_display( view3->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
