CLASS zcl_wrong_namespace DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.
    METHODS view_display.
    METHODS popup_display.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_wrong_namespace IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_navigated( ).
      view_display( ).
    ELSEIF client->check_on_event( `POPUP` ).
      popup_display( ).
    ENDIF.

  ENDMETHOD.

  METHOD view_display.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
        )->ele( n = `View` ns = `mvc`
            )->a( n = `xmlns`       v = `sap.m`
            )->a( n = `xmlns:mvc`   v = `sap.ui.core.mvc`
            )->a( n = `xmlns:uxap`  v = `sap.uxap`
            )->a( n = `xmlns:form`  v = `sap.ui.layout.form`

            )->ele( `Page`
                )->a( n = `title`  v = `Wrong namespaces`

                " the name is right, the ns is missing - a prefix is declared
                )->tag( `ObjectPageLayout`
                " the other way round: a sap.m control under a prefix
                )->tag( n = `Button` ns = `uxap`
                    )->a( n = `text`   v = `Open`
                    )->a( n = `press`  v = client->_event( `POPUP` )

                )->ele( n = `SimpleForm` ns = `form`
                    )->ele( n = `content` ns = `form`
                        " three libraries have a Title, none of them is the form's
                        )->tag( n = `Title` ns = `form`
                            )->a( n = `text`  v = `Address`
                        " a typo stays a typo
                        )->tag( `Labell`
                            )->a( n = `text`  v = `Street` ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.

  METHOD popup_display.

    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory(
        )->ele( n = `FragmentDefinition` ns = `core`
            )->a( n = `xmlns`       v = `sap.m`
            )->a( n = `xmlns:core`  v = `sap.ui.core`

            )->ele( `Dialog`
                )->a( n = `title`  v = `No prefix for it`
                " sap.ui.table is declared nowhere in this document
                )->tag( `TreeTable` ).

    client->popup_display( popup->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
