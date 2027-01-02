CLASS zcl_value_grammar DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA span TYPE string VALUE `L6 M6 S12`.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_value_grammar IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`         v = `sap.m`
              )->a( n = `xmlns:mvc`     v = `sap.ui.core.mvc`
              )->a( n = `xmlns:layout`  v = `sap.ui.layout`
              )->a( n = `xmlns:grid`    v = `sap.ui.layout.cssgrid`

              )->ele( `Page`
                  )->a( n = `title`  v = `Values with a grammar of their own`

                  " ---- the type refuses them: reported
                  )->tag( n = `Grid` ns = `layout`
                      )->a( n = `defaultSpan`  v = `S12 M6 L4`
                  )->tag( n = `Grid` ns = `layout`
                      )->a( n = `defaultSpan`  v = `4 6 12`
                  )->tag( n = `CSSGrid` ns = `grid`
                      )->a( n = `gridGap`  v = `1 rem`

                  " ---- accepted, or bound: not reported
                  )->tag( n = `Grid` ns = `layout`
                      )->a( n = `defaultSpan`    v = `XL3 L4 M6 S12`
                      )->a( n = `defaultIndent`  v = `l0 m0`
                  )->tag( n = `Grid` ns = `layout`
                      )->a( n = `defaultSpan`  v = client->_bind( span )
                  )->tag( n = `CSSGrid` ns = `grid`
                      )->a( n = `gridGap`  v = ` 1rem  2rem ` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
