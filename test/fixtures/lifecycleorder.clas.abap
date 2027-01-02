CLASS zcl_lifecycle_order DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA user TYPE string.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.

    METHODS view_display.
    METHODS guard.
    METHODS nested.
    METHODS fine.
  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_lifecycle_order IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_navigated( ).
      view_display( ).
    ELSEIF client->check_on_init( ). " reported: the init branch is dead
      user = `DEVELOPER`.
    ELSEIF me->client->check_on_nav_back( ) = abap_true AND user IS INITIAL. " reported
      user = `BACK`.
    ELSEIF client->check_on_event( `SAVE` ).
      guard( ).
      nested( ).
      fine( ).
    ENDIF.

  ENDMETHOD.


  METHOD guard.

    IF client->check_on_event( `SAVE` ) OR client->check_on_navigated( ).
      view_display( ).
      RETURN.
    ENDIF.

    IF client->check_on_init( ). " reported: behind a block that leaves
      user = `X`.
    ENDIF.

  ENDMETHOD.


  METHOD nested.

    IF client->check_on_navigated( ).
      view_display( ).
    ELSE.
      IF user IS INITIAL.
        IF client->check_on_event( `SAVE` ) OR client->check_on_init( ). " reported
          user = `X`.
        ENDIF.
      ENDIF.
    ENDIF.

  ENDMETHOD.


  METHOD fine.

    " the narrow question first
    IF client->check_on_init( ).
      user = `X`.
    ELSEIF client->check_on_nav_back( ).
      user = `Y`.
    ELSEIF client->check_on_navigated( ).
      view_display( ).
    ENDIF.

    " inside the navigated branch
    IF client->check_on_navigated( ).
      IF client->check_on_init( ).
        user = `X`.
      ENDIF.
      view_display( ).
    ENDIF.

    " navigated AND something: the rest falls through
    IF client->check_on_navigated( ) AND user IS NOT INITIAL.
      view_display( ).
    ELSEIF client->check_on_init( ).
      user = `X`.
    ENDIF.

    " negated, and a question the chain cannot answer
    IF NOT client->check_on_navigated( ).
      user = `Z`.
    ELSEIF client->check_on_init( ).
      user = `X`.
    ENDIF.
    IF client->check_on_navigated( ) = abap_false.
      user = `Z`.
    ELSEIF client->check_on_init( ).
      user = `X`.
    ENDIF.

    " a RETURN in one arm says nothing about the next one
    IF user = `A`.
      IF client->check_on_navigated( ).
        RETURN.
      ENDIF.
    ELSEIF client->check_on_init( ).
      user = `X`.
    ENDIF.

    " a RETURN that is not always reached
    IF client->check_on_navigated( ).
      IF user IS INITIAL.
        RETURN.
      ENDIF.
    ENDIF.
    IF client->check_on_init( ).
      user = `X`.
    ENDIF.

  ENDMETHOD.


  METHOD view_display.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
        )->ele( n = `View` ns = `mvc`
            )->a( n = `xmlns`      v = `sap.m`
            )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

            )->ele( `Page`
                )->a( n = `title`  v = `Lifecycle order`

                )->tag( `Input`
                    )->a( n = `value`  v = client->_bind( user )
                )->tag( `Button`
                    )->a( n = `text`   v = `Save`
                    )->a( n = `press`  v = client->_event( `SAVE` ) ).
    client->view_display( view->stringify( ) ).

  ENDMETHOD.

ENDCLASS.
