CLASS zcl_fixture_reftolocal DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES ty_t_rows TYPE STANDARD TABLE OF string WITH EMPTY KEY.
    DATA mr_data  TYPE REF TO data.
    DATA mr_row   TYPE REF TO data.
    DATA mr_alias TYPE REF TO data.
    DATA mr_heap  TYPE REF TO data.
    DATA mt_rows  TYPE ty_t_rows.
    CLASS-DATA gr_kept TYPE REF TO data.

  PROTECTED SECTION.
    METHODS load.
    METHODS keep IMPORTING VALUE(it_copy) TYPE ty_t_rows it_caller TYPE ty_t_rows.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_fixture_reftolocal IMPLEMENTATION.

  METHOD z2ui5_if_app~main.
    load( ).
    keep( it_copy = mt_rows it_caller = mt_rows ).
    client->message_toast_display( |{ lines( mt_rows ) }| ).
  ENDMETHOD.


  METHOD load.
    DATA lt_result TYPE ty_t_rows.
    STATICS st_kept TYPE ty_t_rows.
    lt_result = VALUE #( ( `a` ) ( `b` ) ).
    SELECT * FROM t000 INTO TABLE @DATA(lt_clients).

    mr_data = REF #( lt_result ).
    GET REFERENCE OF lt_clients INTO me->mr_row.
    mr_row = REF #( lt_result[ 1 ] ).
    LOOP AT lt_result ASSIGNING FIELD-SYMBOL(<row>).
      gr_kept = REF #( <row> ).
    ENDLOOP.

    mr_alias = REF #( mt_rows ).
    mr_heap = NEW ty_t_rows( lt_result ).
    CREATE DATA mr_heap TYPE ty_t_rows.
    mr_data = REF #( st_kept ).
  ENDMETHOD.


  METHOD keep.
    mr_data = REF #( it_copy ).
    mr_row = REF #( it_caller ).
  ENDMETHOD.

ENDCLASS.
