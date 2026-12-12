CLASS zcl_fixture_runtimenames DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    CONSTANTS c_confirm TYPE string VALUE `z2ui5_cl_pop_to_confirm`.
    CONSTANTS c_loader  TYPE string VALUE 'Z2UI5_CL_POP_JS_LOADER'.
    CONSTANTS c_text    TYPE string VALUE `z2ui5_cl_pop_to_confirm was replaced`.
ENDCLASS.

CLASS zcl_fixture_runtimenames IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    DATA lo TYPE REF TO object.
    DATA lv_class TYPE string.
    lv_class = `z2ui5_cl_util_api_cloud`.
    CREATE OBJECT lo TYPE ('Z2UI5_CL_SRT_TYPEDESCR').
    CALL METHOD ('z2ui5_cl_pop_js_loader')=>load.
    DATA(lo_a) = cl_abap_typedescr=>describe_by_name( `z2ui5_cl_util_api_cloud` ).
    DATA(lo_b) = cl_abap_classdescr=>describe_by_name( p_name = |Z2UI5_CL_POP_JS_LOADER| ).
    CREATE OBJECT lo TYPE (lv_class).
    client->message_toast_display( `z2ui5_cl_pop_js_loader` ).
    client->message_toast_display( c_text ).
  ENDMETHOD.
ENDCLASS.
