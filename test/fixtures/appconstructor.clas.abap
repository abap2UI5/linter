CLASS zcl_appconstructor DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mv_workplace TYPE string.
    METHODS constructor
      IMPORTING
        workplace TYPE clike
        mode      TYPE string OPTIONAL
        title     TYPE string DEFAULT `Workplace`.
ENDCLASS.

CLASS zcl_appconstructor IMPLEMENTATION.
  METHOD constructor.
    mv_workplace = |{ workplace }{ mode }{ title }|.
  ENDMETHOD.

  METHOD z2ui5_if_app~main.
    client->message_toast_display( mv_workplace ).
  ENDMETHOD.
ENDCLASS.
