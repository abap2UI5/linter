CLASS zcl_session_state DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA status TYPE string.
    DATA gs_kept TYPE ty_order.

  PROTECTED SECTION.
  PRIVATE SECTION.
    " ---- reported
    CLASS-DATA gs_order TYPE ty_order.
    CLASS-DATA gt_items TYPE ty_items.
    CLASS-DATA go_api TYPE REF TO zcl_order_api.
    CLASS-DATA gv_selected TYPE string.
    CLASS-DATA gv_page TYPE i.
    " ---- not reported
    CLASS-DATA gt_buffer TYPE ty_items.
    CLASS-DATA gv_client TYPE string.
    CLASS-DATA gv_system TYPE string.
    CLASS-DATA gv_handed_over TYPE string.
    CLASS-DATA gv_text TYPE string.
    CLASS-DATA gv_never_read TYPE string.

    METHODS on_init.
    METHODS on_event
      IMPORTING
        client TYPE REF TO z2ui5_if_client.
    METHODS save.
    METHODS items
      RETURNING
        VALUE(result) TYPE ty_items.
ENDCLASS.


CLASS zcl_session_state IMPLEMENTATION.

  METHOD class_constructor.
    gv_client = sy-mandt.
  ENDMETHOD.

  METHOD z2ui5_if_app~main.

    gv_system = sy-sysid.

    IF client->check_on_init( ).
      on_init( ).
      status = gv_handed_over.
    ELSEIF client->check_on_event( ).
      on_event( client ).
    ENDIF.

  ENDMETHOD.

  METHOD on_init.

    SELECT SINGLE * FROM zorder INTO @gs_order WHERE id = `1`.
    SELECT * FROM zitem INTO TABLE @gt_items.
    go_api = NEW #( ).
    gv_page = 1.
    gv_text = `first`.
    gv_never_read = `x`.
    gs_kept = gs_order.

    CALL FUNCTION 'ENQUEUE_EZORDER'
      EXPORTING
        id = gs_order-id.

  ENDMETHOD.

  METHOD on_event.

    CASE client->get_event( ).
      WHEN `SELECT`.
        gv_selected = client->get_event_arg( ).
        gv_handed_over = gv_selected.
      WHEN `NEXT`.
        gv_page = gv_page + 1.
      WHEN `DELETE`.
        DELETE FROM zorder WHERE id = @gv_selected.
      WHEN `SAVE`.
        save( ).
      WHEN `CHECK`.
        LOOP AT gt_items INTO DATA(item).
          status = item-name.
        ENDLOOP.
        go_api->check( gs_kept ).
      WHEN `PRINT`.
        gv_text = `printed`.
        status = |{ gv_text }{ gv_client }| && gv_text && gv_client && gv_system.
        LOOP AT items( ) INTO item.
          status = item-name.
        ENDLOOP.
        CALL FUNCTION 'ENQUEUE_EZPRINT'.
        CALL FUNCTION 'DEQUEUE_EZPRINT'.
    ENDCASE.

  ENDMETHOD.

  METHOD save.

    UPDATE zorder FROM @gs_order.
    COMMIT WORK.
    CALL FUNCTION 'DEQUEUE_EZORDER'
      EXPORTING
        id = gs_order-id.

  ENDMETHOD.

  METHOD items.

    IF gt_buffer IS INITIAL.
      SELECT * FROM zitem INTO TABLE @gt_buffer.
    ENDIF.
    result = gt_buffer.

  ENDMETHOD.

ENDCLASS.
