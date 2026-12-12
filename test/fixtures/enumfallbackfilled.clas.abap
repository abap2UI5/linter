CLASS zcl_fixture_enumfallbackfilled DEFINITION PUBLIC.

* A board whose cards are written in every shape an app uses - a work area
* filled in a loop, an inline row inserted at an index, a FOR comprehension,
* a fix-up through a cursor - and every one of them sets AVATAR_COLOR, to a
* literal or to a SWITCH/COND whose every branch is one. No card can ship an
* initial colour, so enum-binding-no-fallback has nothing to say about
* backgroundColor="{AVATAR_COLOR}". The test rewrites one write at a time
* into a shape that CAN leave it initial, and the finding comes back.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES:
      BEGIN OF ty_card,
        id           TYPE i,
        title        TYPE string,
        avatar_color TYPE string,
      END OF ty_card.
    DATA mt_cards TYPE STANDARD TABLE OF ty_card WITH EMPTY KEY.

  PRIVATE SECTION.
    METHODS fill.
    METHODS add_card.
ENDCLASS.


CLASS zcl_fixture_enumfallbackfilled IMPLEMENTATION.

  METHOD z2ui5_if_app~main.
    IF client->check_on_init( ).
      fill( ).
    ENDIF.
    IF client->get( )-event = `ADD`.
      add_card( ).
    ENDIF.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:f` v = `sap.f`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( n = `Page`
            )->ele( n = `List`
                )->a( n = `items` v = client->_bind( mt_cards )
                )->ele( n = `CustomListItem`
                    )->ele( n = `Avatar` ns = `f`
                        )->a( n = `initials` v = `{TITLE}`
                        )->a( n = `backgroundColor` v = `{AVATAR_COLOR}` ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.

  METHOD fill.
    DATA ls_card TYPE ty_card.
    DO 3 TIMES.
      CLEAR ls_card.
      ls_card-id = sy-index.
      ls_card-title = |Card { sy-index }|.
      ls_card-avatar_color = SWITCH #( sy-index WHEN 1 THEN `Accent1` WHEN 2 THEN `Accent2` ELSE `Accent3` ).
      APPEND ls_card TO mt_cards.
    ENDDO.
    LOOP AT mt_cards ASSIGNING FIELD-SYMBOL(<card>).
      <card>-title = to_upper( <card>-title ).
      <card>-avatar_color = `Accent6`.
    ENDLOOP.
  ENDMETHOD.

  METHOD add_card.
    INSERT VALUE #( id = lines( mt_cards ) + 1
                    title = `New`
                    avatar_color = COND #( WHEN lines( mt_cards ) > 5 THEN `Accent9` ELSE `Accent10` ) )
      INTO mt_cards INDEX 1.
  ENDMETHOD.

ENDCLASS.
