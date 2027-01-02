CLASS zcl_structure_declarations DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.

    CONSTANTS c_length TYPE i VALUE 10.
    CONSTANTS c_open   TYPE string VALUE `open`.

    TYPES: BEGIN OF ty_s_address,
             street TYPE string,
             city   TYPE string,
           END OF ty_s_address.
    TYPES ty_t_addresses TYPE STANDARD TABLE OF ty_s_address WITH EMPTY KEY.

    " a chain that stops for its includes and goes on behind them
    TYPES: BEGIN OF ty_s_order,
             id TYPE string.
             INCLUDE TYPE ty_s_address.
             INCLUDE TYPE ty_s_address AS ship RENAMING WITH SUFFIX _ship.
             INCLUDE
               TYPE LINE OF ty_t_addresses AS bill RENAMING WITH SUFFIX _bill.
    TYPES:   note TYPE string,
           END OF ty_s_order.

    " every component the long way round
    TYPES: BEGIN  OF  ty_s_item  ##NEEDED,
             pos           TYPE string  ##NO_TEXT,
             code(4)       TYPE c,
             unit          TYPE c LENGTH c_length,
             text          TYPE
               string,
             changed       LIKE sy-datum,
             BEGIN  OF  price,
               amount      TYPE p LENGTH 8 DECIMALS 2,
             END  OF  price,
             delivery      TYPE LINE OF ty_t_addresses,
             price_copy    TYPE ty_s_order-note,
           END  OF  ty_s_item.

    DATA orders TYPE STANDARD TABLE OF ty_s_order WITH EMPTY KEY.
    DATA items  TYPE STANDARD TABLE OF ty_s_item WITH EMPTY KEY.
    DATA: BEGIN OF filter,
            status TYPE string VALUE c_open ##NO_TEXT,
            owner  TYPE string VALUE zcl_other=>c_owner,
            last   LIKE LINE OF items,
          END OF filter.
    " a structure of another system object: its fields cannot be listed
    DATA: BEGIN OF flight.
            INCLUDE STRUCTURE sflight AS key.
    DATA:   remark TYPE string,
          END OF flight.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_structure_declarations IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    TYPES: BEGIN OF ty_s_item,
             local_only TYPE string,
           END OF ty_s_item.

    IF client->check_on_navigated( ).
      DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
          )->ele( n = `View` ns = `mvc`
              )->a( n = `xmlns`      v = `sap.m`
              )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

              )->ele( `Page`
                  )->a( n = `title`  v = `Structures in every spelling`

                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( orders )
                      )->ele( `CustomListItem`
                          )->ele( `VBox`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{ID} {STREET} {CITY}`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{STREET_SHIP} {CITY_BILL} {NOTE}`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{STREET_NOPE1}`
                          )->end(
                      )->end(
                  )->end(

                  )->ele( `List`
                      )->a( n = `items`  v = client->_bind( items )
                      )->ele( `CustomListItem`
                          )->ele( `VBox`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{POS} {CODE} {UNIT} {TEXT} {CHANGED}`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{PRICE/AMOUNT} {DELIVERY/CITY} {PRICE_COPY}`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{DELIVERY/NOPE2}`
                              )->tag( `Text`
                                  )->a( n = `text`  v = `{LOCAL_ONLY}`
                          )->end(
                      )->end(
                  )->end(

                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( filter-status )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( filter-owner )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( filter-last-delivery-city )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( filter-nope3 )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( flight-carrid )
                  )->tag( `Text`
                      )->a( n = `text`  v = client->_bind( flight-remark ) ).
      client->view_display( view->stringify( ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
