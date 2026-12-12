CLASS zcl_fixture_inputmember DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mt_keys TYPE string_table.
ENDCLASS.

CLASS zcl_fixture_inputmember IMPLEMENTATION.
  METHOD z2ui5_if_app~main.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`      v = `sap.m`
        )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`
        )->a( n = `xmlns:core` v = `sap.ui.core`

        )->ele( `Page`

            " reported on selectedKeys - a MultiComboBox has no selectedKey
            )->ele( `MultiComboBox`
                )->a( n = `placeholder` v = `pick some`
                )->tag( n = `Item` ns = `core`
                    )->a( n = `key`  v = `A`
                    )->a( n = `text` v = `A`
            )->end(

            " reported on selectedKey - a ComboBox has it
            )->ele( `ComboBox`
                )->a( n = `placeholder` v = `pick one`
                )->tag( n = `Item` ns = `core`
                    )->a( n = `key`  v = `A`
                    )->a( n = `text` v = `A`
            )->end(

            " ok - the MultiComboBox's own property is bound
            )->ele( `MultiComboBox`
                )->a( n = `selectedKeys` v = client->_bind( mt_keys )
                )->tag( n = `Item` ns = `core`
                    )->a( n = `key`  v = `A`
                    )->a( n = `text` v = `A`
            )->end(

        )->end(
    )->end( ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.
ENDCLASS.
