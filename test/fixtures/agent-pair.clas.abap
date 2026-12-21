CLASS zcl_agent_pair DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
ENDCLASS.
CLASS zcl_agent_pair IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    DATA(root) = z2ui5_cl_ui5_view_builder=>factory( ).
    DATA(view) = root->ele( n = `View` ns = `mvc` ).
    view->a( n = `xmlns` v = `sap.m` ).
    view->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` ).
    view->tag( `Page` ).
    client->view_display( root->stringify( ) ).
    DATA(pop) = z2ui5_cl_ui5_view_builder=>factory( ).
    DATA(dialog) = pop->ele( n = `FragmentDefinition` ns = `core` ).
    dialog->a( n = `xmlns` v = `sap.m` ).
    dialog->tag( `Dialog` ).
    client->popup_display( pop->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
