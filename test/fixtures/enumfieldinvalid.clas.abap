CLASS zcl_enum_field_invalid DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES:
      BEGIN OF ty_row,
        type   TYPE string,
        title  TYPE string,
        state  TYPE string,
        mapped TYPE string,
      END OF ty_row.
    TYPES ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA messages TYPE ty_rows.
    DATA raw TYPE ty_rows.
    DATA strip_type TYPE string.
    DATA strip_start TYPE string VALUE `Sucess`.
    DATA strip_replaced TYPE string.
    DATA strip_read TYPE string.
    DATA strip_arm TYPE string.
    DATA strip_expression TYPE string.
    DATA select_state TYPE string.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_enum_field_invalid IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).

      " ---- an ABAP message type, a typo and a colour name: reported
      messages = VALUE #( ( type = `E`       title = `Broken`  state = `Error`   mapped = `E` )
                          ( type = `Success` title = `Fine`    state = `Succes`  mapped = `S` )
                          ( type = 'Error'   title = `E`       state = COND #( WHEN raw IS INITIAL THEN `red` ELSE `None` ) ) ).
      strip_type = `W`.

      " ---- written again before it is shown, or read and so perhaps mapped: not reported
      strip_replaced = `E`.
      strip_replaced = `Error`.
      strip_read = `E`.
      IF strip_read = `E`.
        strip_read = `Error`.
      ENDIF.
      LOOP AT messages REFERENCE INTO DATA(row).
        row->mapped = SWITCH #( row->mapped WHEN `E` THEN `Error` ELSE `Success` ).
      ENDLOOP.

      " ---- bound through an expression, to a control that does not throw, or not at all: not reported
      strip_expression = `E`.
      select_state = `E`.
      raw = VALUE #( ( type = `E` title = `not bound` ) ).

      " ---- one arm of an IF does not replace what the other writes: reported
      IF raw IS INITIAL.
        strip_arm = `Warnning`.
      ELSE.
        strip_arm = `Warning`.
      ENDIF.

      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Values an enum does not have`

                  )->tag( `MessageStrip`
                      )->a( n = `type`  v = client->_bind( strip_type )
                  )->tag( `MessageStrip`
                      )->a( n = `type`  v = client->_bind( strip_start )
                  )->tag( `MessageStrip`
                      )->a( n = `type`  v = client->_bind( strip_replaced )
                  )->tag( `MessageStrip`
                      )->a( n = `type`  v = client->_bind( strip_read )
                  )->tag( `MessageStrip`
                      )->a( n = `type`  v = client->_bind( strip_arm )
                  )->tag( `MessageStrip`
                      )->a( n = `type`  v = |\{= ${ client->_bind( strip_expression ) } === 'E' ? 'Error' : 'None' \}|
                  )->tag( `Select`
                      )->a( n = `valueState`  v = client->_bind( select_state )

                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( messages )
                      )->ele( `CustomListItem`
                          )->ele( `VBox`
                              )->tag( `MessageStrip`
                                  )->a( n = `type`  v = `{TYPE}`
                                  )->a( n = `text`  v = `{TITLE}`
                              )->tag( `MessageStrip`
                                  )->a( n = `type`  v = `{MAPPED}`
                              )->tag( `ObjectStatus`
                                  )->a( n = `state`  v = `{STATE}` ).
      client->view_display( view->stringify( ) ).

    ELSEIF client->check_on_event( `SAVE` ).
      " ---- an event writes it: reported
      messages[ 1 ]-type = `S`.
      INSERT VALUE #( type = `i` title = `New` state = `None` mapped = `S` ) INTO TABLE messages.
      LOOP AT messages ASSIGNING FIELD-SYMBOL(<row>).
        <row>-state = `Eror`.
      ENDLOOP.
    ENDIF.

  ENDMETHOD.
ENDCLASS.
