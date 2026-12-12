" A subclass whose superclass is not in the linted repository: nothing is
" known about the view it displays, so nothing is judged about it.
CLASS zcl_fx_iv_orphan DEFINITION PUBLIC INHERITING FROM zcl_fx_iv_elsewhere CREATE PUBLIC.

  PROTECTED SECTION.
    METHODS add_content REDEFINITION.

ENDCLASS.


CLASS zcl_fx_iv_orphan IMPLEMENTATION.

  METHOD add_content.

    content->ele( `Text`
        )->a( n = `text` v = `orphan` ).

  ENDMETHOD.

ENDCLASS.
