CLASS zcl_dialogfocus DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_row,
             name TYPE string,
           END OF ty_row.
    DATA mt_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA mv_search TYPE string.
  PROTECTED SECTION.
    METHODS searchfield_in_table.
    METHODS focus_set.
    METHODS choices_only.
    METHODS select_first.
    METHODS popovers.
ENDCLASS.

CLASS zcl_dialogfocus IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    searchfield_in_table( ).
    focus_set( ).
    choices_only( ).
    select_first( ).
    popovers( ).
  ENDMETHOD.

  METHOD searchfield_in_table.
    " the shop-floor case: the table's SearchField takes the focus
    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory( ).
    popup->ele( n = `FragmentDefinition` ns = `core`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:core` v = `sap.ui.core`
        )->ele( `Dialog`
            )->a( n = `title` v = `Pick a row`
            )->ele( `beginButton`
                )->tag( `Button`
                    )->a( n = `text` v = `Close`
                    )->a( n = `press` v = client->_event( `CLOSE` )
            )->end(
            )->ele( `Table`
                )->a( n = `items` v = client->_bind( mt_rows )
                )->ele( `headerToolbar`
                    )->ele( `Toolbar`
                        )->tag( `SearchField`
                            )->a( n = `value` v = client->_bind_edit( mv_search )
                    )->end(
                )->end(
                )->ele( `columns`
                    )->ele( `Column`
                        )->tag( `Text`
                            )->a( n = `text` v = `Name`
                    )->end(
                )->end(
                )->ele( `items`
                    )->ele( `ColumnListItem`
                        )->tag( `Text`
                            )->a( n = `text` v = `{NAME}` ).
    client->popup_display( popup->stringify( ) ).
  ENDMETHOD.

  METHOD focus_set.
    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory( ).
    popup->ele( n = `FragmentDefinition` ns = `core`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:core` v = `sap.ui.core`
        )->ele( `Dialog`
            )->a( n = `id` v = `xDialog`
            )->a( n = `initialFocus` v = `xDialog`
            )->a( n = `title` v = `Search`
            )->tag( `SearchField`
                )->a( n = `value` v = client->_bind_edit( mv_search )
            )->ele( `beginButton`
                )->tag( `Button`
                    )->a( n = `text` v = `Close`
                    )->a( n = `press` v = client->_event( `CLOSE` ) ).
    client->popup_display( popup->stringify( ) ).
  ENDMETHOD.

  METHOD choices_only.
    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory( ).
    popup->ele( n = `FragmentDefinition` ns = `core`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:core` v = `sap.ui.core`
        )->ele( `Dialog`
            )->a( n = `title` v = `Options`
            )->tag( `CheckBox`
                )->a( n = `text` v = `a`
            )->tag( `RadioButton`
                )->a( n = `text` v = `b`
            )->tag( `Switch`
            )->tag( `Input`
                )->a( n = `enabled` v = `false`
            )->ele( `beginButton`
                )->tag( `Button`
                    )->a( n = `text` v = `Close`
                    )->a( n = `press` v = client->_event( `CLOSE` ) ).
    client->popup_display( popup->stringify( ) ).
  ENDMETHOD.

  METHOD select_first.
    DATA(popup) = z2ui5_cl_ui5_view_builder=>factory( ).
    popup->ele( n = `FragmentDefinition` ns = `core`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:core` v = `sap.ui.core`
        )->ele( `Dialog`
            )->a( n = `title` v = `Edit`
            )->tag( `Label`
                )->a( n = `text` v = `Kind`
            )->tag( `Select`
            )->tag( `Input`
                )->a( n = `value` v = client->_bind_edit( mv_search )
            )->ele( `dependents`
                )->ele( `Dialog`
                    )->tag( `Input`
                )->end(
            )->end(
            )->ele( `beginButton`
                )->tag( `Button`
                    )->a( n = `text` v = `Close`
                    )->a( n = `press` v = client->_event( `CLOSE` ) ).
    client->popup_display( popup->stringify( ) ).
  ENDMETHOD.

  METHOD popovers.
    DATA(popover) = z2ui5_cl_ui5_view_builder=>factory( ).
    popover->ele( n = `FragmentDefinition` ns = `core`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:core` v = `sap.ui.core`
        )->ele( `Popover`
            )->a( n = `title` v = `Note`
            )->tag( `TextArea`
                )->a( n = `value` v = client->_bind_edit( mv_search )
        )->end(
        )->ele( `Popover`
            )->a( n = `title` v = `Note`
            )->tag( `DatePicker`
            )->ele( `endButton`
                )->tag( `Button`
                    )->a( n = `text` v = `Close`
                    )->a( n = `press` v = client->_event( `CLOSE` ) ).
    client->popover_display( xml = popover->stringify( ) by_id = `anchor` ).
  ENDMETHOD.
ENDCLASS.
