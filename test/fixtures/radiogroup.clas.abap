CLASS zcl_fixture_radiogroup DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mode_idx TYPE i.
ENDCLASS.

CLASS zcl_fixture_radiogroup IMPLEMENTATION.
  METHOD z2ui5_if_app~main.

    IF client->check_on_event( `MODE` ).
      client->message_toast_display( |mode { mode_idx }| ).
    ENDIF.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`

        )->ele( `Page`

            " ok - the group carries the choice back through selectedIndex
            )->ele( `RadioButtonGroup`
                )->a( n = `selectedIndex` v = client->_bind( mode_idx )
                )->ele( `buttons`
                    )->tag( `RadioButton`
                        )->a( n = `text` v = `bound A`
                    )->tag( `RadioButton`
                        )->a( n = `text` v = `bound B`
                )->end(
            )->end(

            " ok - the group's select event reaches the backend
            )->ele( `RadioButtonGroup`
                )->a( n = `select` v = client->_event( `MODE` )
                )->tag( `RadioButton`
                    )->a( n = `text` v = `wired A`
                )->tag( `RadioButton`
                    )->a( n = `text` v = `wired B`
            )->end(

            " reported on each button - a literal index and no event: the choice goes nowhere
            )->ele( `RadioButtonGroup`
                )->a( n = `selectedIndex` v = `1`
                )->tag( `RadioButton`
                    )->a( n = `text` v = `literal A`
                )->tag( `RadioButton`
                    )->a( n = `text` v = `literal B`
            )->end(

            " reported - a button outside any group is still judged on its own
            )->tag( `RadioButton`
                )->a( n = `groupName` v = `loose`
                )->a( n = `text`      v = `loose`

        )->end(
    )->end( ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.
ENDCLASS.
