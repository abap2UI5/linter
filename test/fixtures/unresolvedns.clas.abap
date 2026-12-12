CLASS zcl_fixture_unresolvedns DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
  PROTECTED SECTION.
    METHODS get_namespace RETURNING VALUE(result) TYPE string.
    METHODS get_prefix    RETURNING VALUE(result) TYPE string.
ENDCLASS.

CLASS zcl_fixture_unresolvedns IMPLEMENTATION.
  METHOD get_namespace.
    result = `sap.ui.layout`.
  ENDMETHOD.

  METHOD get_prefix.
    result = `form`.
  ENDMETHOD.

  METHOD z2ui5_if_app~main.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns`     v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->ele( `Page`

            " ok - xmlns:l is declared, to a value the linter cannot resolve
            )->ele( `VBox`
                )->a( n = `xmlns:l` v = get_namespace( )
                )->tag( n = `Grid` ns = `l`
            )->end(

            " ok - an attribute whose name the linter cannot resolve may declare any prefix
            )->ele( `VBox`
                )->a( n = |xmlns:{ get_prefix( ) }| v = `sap.ui.layout.form`
                )->tag( n = `SimpleForm` ns = `form`
            )->end(

            " reported - outside both: nothing declares f here
            )->tag( n = `SimpleForm` ns = `f`

        )->end(
    )->end( ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.
ENDCLASS.
