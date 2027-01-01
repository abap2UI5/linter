CLASS zcl_spacing_class DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_spacing_class IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Spacing classes`
                  )->a( n = `class`  v = `sapUiContentPadding sapUiResponsivePadding--header`

                  " ---- a typo, a letter case, a class that was never there
                  )->tag( `Text`
                      )->a( n = `text`   v = `a typo`
                      )->a( n = `class`  v = `sapUiSmalMargin`
                  )->tag( `Text`
                      )->a( n = `text`   v = `two tokens, one wrong`
                      )->a( n = `class`  v = `sapUiTinyMarginTop sapUiContentPading`
                  )->tag( `Text`
                      )->a( n = `text`   v = `letter case`
                      )->a( n = `class`  v = `sapuimediummarginbottom`
                  )->tag( `Text`
                      )->a( n = `text`   v = `no such side`
                      )->a( n = `class`  v = `sapUiSmallMarginLeft`

                  " ---- UI5's, or the app's own: not reported
                  )->tag( `Text`
                      )->a( n = `text`   v = `the utilities`
                      )->a( n = `class`  v = `sapUiSmallMargin sapUiLargeMarginBeginEnd sapUiNoMarginTop sapUiTinyNegativeMarginBeginEnd`
                  )->tag( `Text`
                      )->a( n = `text`   v = `other UI5 classes`
                      )->a( n = `class`  v = `sapUiSizeCompact sapMTB sapUiForceWidthAuto` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
