CLASS zcl_like_declarations DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_row,
             id   TYPE i,
             name TYPE string,
           END OF ty_row.
    TYPES ty_rows TYPE STANDARD TABLE OF ty_row WITH DEFAULT KEY.
    TYPES: BEGIN OF ty_screen,
             title TYPE string,
             sel   TYPE ty_row,
           END OF ty_screen.
    DATA ms_screen TYPE ty_screen.
    DATA mt_rows TYPE ty_rows.
    DATA mt_inline TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    " ---- the row of a table, by the data object and by the type
    DATA ms_like_line LIKE LINE OF mt_rows.
    DATA ms_like_inline LIKE LINE OF mt_inline READ-ONLY.
    DATA ms_line_of TYPE LINE OF ty_rows.
    " ---- a component of a structure, a scalar and a structure
    DATA mv_like_title LIKE ms_screen-title.
    DATA ms_like_sel LIKE ms_screen-sel.
    " ---- a table of a data object's type
    DATA mt_like_tab LIKE STANDARD TABLE OF ms_like_line WITH EMPTY KEY.
    DATA mt_like_plain LIKE TABLE OF ms_screen-sel.
    " ---- a lender this source does not show: declared, shape unknown
    DATA ms_foreign_line TYPE LINE OF ztt_not_here.
    DATA ms_foreign_like LIKE LINE OF zcl_not_here=>gt_rows.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_like_declarations IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = client->_bind( mv_like_title )

                  )->tag( `Input`
                      )->a( n = `value`        v = client->_bind( ms_like_line-name )
                      )->a( n = `description`  v = client->_bind( ms_like_line-nope1 )
                  )->tag( `Input`
                      )->a( n = `value`        v = client->_bind( ms_line_of-name )
                      )->a( n = `description`  v = client->_bind( ms_line_of-nope2 )
                  )->tag( `Input`
                      )->a( n = `value`        v = client->_bind( ms_like_sel-name )
                      )->a( n = `description`  v = client->_bind( ms_like_sel-nope3 )
                  )->tag( `Input`
                      )->a( n = `value`        v = client->_bind( ms_like_inline-name )
                      )->a( n = `description`  v = client->_bind( ms_foreign_line-anything )
                      )->a( n = `placeholder`  v = client->_bind( ms_foreign_like-anything )

                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mt_like_tab )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{NAME}`
                              )->a( n = `info`   v = `{NOPE4}`
                      )->end(
                  )->end(
                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( mt_like_plain )
                      )->ele( `items`
                          )->tag( `StandardListItem`
                              )->a( n = `title`  v = `{NAME}`
                              )->a( n = `info`   v = `{NOPE5}` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
