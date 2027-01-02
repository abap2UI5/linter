CLASS zcl_attribute_declarations DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.

    CONSTANTS c_length  TYPE i VALUE 20.
    CONSTANTS c_success TYPE string VALUE `Success`.
    CONSTANTS: BEGIN OF c_defaults,
                 title TYPE string VALUE `New`,
                 owner TYPE string VALUE `me`,
               END OF c_defaults.

    TYPES: BEGIN OF ty_s_row,
             id   TYPE string,
             name TYPE string,
           END OF ty_s_row.
    TYPES: BEGIN OF ty_s_screen,
             head TYPE ty_s_row,
             rows TYPE STANDARD TABLE OF ty_s_row WITH EMPTY KEY,
           END OF ty_s_screen.
    TYPES ty_s_line TYPE ty_s_screen-head.

    DATA rows      TYPE STANDARD TABLE OF ty_s_screen-head WITH EMPTY KEY.
    DATA head      TYPE ty_s_screen-head.
    DATA line      TYPE ty_s_line.
    DATA defaults  LIKE c_defaults.
    DATA title(40) TYPE c.
    DATA code      TYPE c LENGTH c_length.
    DATA state     TYPE string VALUE c_success.
    DATA state_far TYPE string VALUE zif_states=>error.
    DATA user      TYPE sy-uname.

  PROTECTED SECTION.
  PRIVATE SECTION.
    METHODS count
      RETURNING
        VALUE(result) TYPE i.
ENDCLASS.


CLASS zcl_attribute_declarations IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = client->_bind( title )

                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( head-name )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( head-nope1 )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( line-name )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( line-nope2 )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( defaults-owner )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( defaults-nope3 )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( user )
                  )->tag( `ObjectStatus`
                      )->a( n = `text`   v = client->_bind( code )
                      )->a( n = `state`  v = client->_bind( state )
                  )->tag( `ObjectStatus`
                      )->a( n = `text`   v = `far`
                      )->a( n = `state`  v = client->_bind( state_far )

                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( rows )
                      )->tag( `StandardListItem`
                          )->a( n = `title`        v = `{NAME}`
                          )->a( n = `description`  v = `{NOPE4}` ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.


  METHOD count.

    " locals that shadow the attributes of that name, in this method only
    DATA rows TYPE string.
    DATA head TYPE i.

    head = strlen( rows ).
    result = head.

  ENDMETHOD.

ENDCLASS.
