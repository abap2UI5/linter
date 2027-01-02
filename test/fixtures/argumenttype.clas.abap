CLASS zcl_argument_type DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES ty_code TYPE c LENGTH 4.
    TYPES:
      BEGIN OF ty_s_row,
        name TYPE string,
        qty  TYPE i,
        unit TYPE c LENGTH 3,
        ext  TYPE zde_elsewhere,
      END OF ty_s_row.
    TYPES ty_t_row TYPE STANDARD TABLE OF ty_s_row WITH EMPTY KEY.

  PROTECTED SECTION.
    DATA count  TYPE i.
    DATA code   TYPE ty_code.
    DATA day    TYPE d.
    DATA title  TYPE string.
    DATA active TYPE abap_bool.
    DATA other  TYPE zde_elsewhere.
    DATA s_row  TYPE ty_s_row.
    DATA t_row  TYPE ty_t_row.
    METHODS render IMPORTING client TYPE REF TO z2ui5_if_client.
    METHODS notify IMPORTING client TYPE REF TO z2ui5_if_client
                             text   TYPE clike.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_argument_type IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      render( client ).
    ELSEIF client->check_on_event( `SAVE` ).
      notify( client = client
              text   = title ).
    ENDIF.

  ENDMETHOD.

  METHOD render.

    DATA(lines) = lines( t_row ).
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    DATA(page) = view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`      v = `sap.m`
        )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

        )->ele( `Page`
            )->a( n = `title`  t = title ).

    " ---- not compatible with the STRING of the builder: reported
    page->tag( `Text`
        )->a( n = `text`      v = count
    )->tag( `Text`
        )->a( n = `text`      t = code
    )->tag( `Text`
        )->a( n = `text`      t = me->day
    )->tag( `Text`
        )->a( n = `text`      v = s_row-qty
    )->tag( `Text`
        )->a( n = `text`      v = 'Save'(001)
    )->tag( `Text`
        )->a( n = `maxLines`  v = 3 ).
    page->tag( `Text`
        )->a( n = `text`  v = lines ).
    LOOP AT t_row ASSIGNING FIELD-SYMBOL(<row>).
      page->tag( `Text`
          )->a( n = `text`  t = <row>-unit ).
    ENDLOOP.
    LOOP AT t_row REFERENCE INTO DATA(row).
      page->tag( `Button`
          )->a( n = `text`   v = `Pick`
          )->a( n = `press`  v = client->_event( val = `PICK` arg = row->qty ) ).
    ENDLOOP.

    " ---- a string, an expression, a literal, a type of somewhere else: not reported
    page->tag( `Text`
        )->a( n = `text`     t = title
        )->a( n = `visible`  b = active
    )->tag( `Text`
        )->a( n = `text`     v = |{ count }|
        )->a( n = `tooltip`  v = 'Save'
    )->tag( `Text`
        )->a( n = `text`     v = |{ 'Save'(001) }|
    )->tag( `Text`
        )->a( n = `text`     t = other
    )->tag( `Text`
        )->a( n = `text`     t = s_row-ext
    )->tag( `Text`
        )->a( n = `text`     t = s_row-name
    )->tag( `Text`
        )->a( n = `text`     v = CONV #( count )
    )->tag( `Text`
        )->a( n = `text`     v = client->_bind( count ) ).
    client->view_display( view->stringify( ) ).

  ENDMETHOD.

  METHOD notify.

    " ---- CLIKE takes what is character-like and refuses a number
    client->message_toast_display( count ).
    client->message_toast_display( text     = code
                                   duration = 3000 ).
    client->message_toast_display( text     = text
                                   duration = `3000` ).
    client->message_toast_display( day ).
    client->message_box_display( count ).
    client->timer_set( event    = `TICK`
                       delay_ms = title ).
    client->timer_set( event    = `TICK`
                       delay_ms = count ).

  ENDMETHOD.

ENDCLASS.
