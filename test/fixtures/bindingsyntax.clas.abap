CLASS zcl_binding_syntax DEFINITION PUBLIC.

  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA count TYPE i.
    DATA name TYPE string.

  PROTECTED SECTION.
    DATA client TYPE REF TO z2ui5_if_client.
    METHODS view_display.
    METHODS get_quoted_path
      RETURNING VALUE(result) TYPE string.

  PRIVATE SECTION.
ENDCLASS.


CLASS zcl_binding_syntax IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    me->client = client.
    IF client->check_on_navigated( ).
      view_display( ).
    ELSEIF client->check_on_event( `GO` ).
      count = count + 1.
    ENDIF.

  ENDMETHOD.

  METHOD view_display.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory(
        )->ele( n = `View` ns = `mvc`
            )->a( n = `xmlns`      v = `sap.m`
            )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`

            )->ele( `Page`
                )->a( n = `title`  v = client->_bind( name )

                " ---- what UI5 parses: nothing is reported
                )->tag( `Text`
                    )->a( n = `text`     v = |\{= ${ client->_bind_path( count ) } > 1 ? 'many' : 'one' \}|
                    )->a( n = `tooltip`  v = |\{= Math.max(${ client->_bind_path( count ) }, 2) + [1, , 3].length \}|
                )->tag( `Text`
                    )->a( n = `text`     v = |\{path: '{ client->_bind_path( count ) }', formatOptions: \{groupingEnabled: true\}\}|
                    )->a( n = `tooltip`  v = `Braces as text: \{ and \}, and a placeholder {0}`
                )->tag( `Button`
                    )->a( n = `text`   v = `Go`
                    )->a( n = `press`  v = client->_event( `GO` )

                " ---- an expression the parser rejects
                )->tag( `Text`
                    )->a( n = `text`     v = |\{= ${ client->_bind_path( count ) } === \}|
                    )->a( n = `tooltip`  v = |\{= ${ client->_bind_path( count ) } > 1 ? 'many' \}|
                )->tag( `Text`
                    )->a( n = `text`     v = |\{= ${ client->_bind_path( count ) } == 1 \}|
                    )->a( n = `tooltip`  v = |Total: \{= ${ client->_bind_path( count ) } + 'open \}|

                " ---- a binding that is never closed, a binding-info object that is none
                )->tag( `Text`
                    )->a( n = `text`     v = `Use { to open a block`
                    )->a( n = `tooltip`  v = |\{path: '{ client->_bind_path( count ) }', formatOptions: \{groupingEnabled: true\}|
                )->tag( `Text`
                    )->a( n = `text`     v = |\{path: '{ client->_bind_path( count ) }', type: \}|
                    )->a( n = `tooltip`  v = |\{path: { client->_bind_path( count ) }\}|

                " ---- a piece the reconstructor cannot read: not the value UI5 parses, not judged
                )->tag( `Text`
                    )->a( n = `text`     v = |\{path: { get_quoted_path( ) }, formatOptions: \{groupingEnabled: true\}\}|
                    )->a( n = `tooltip`  v = |\{= { get_quoted_path( ) } === 1 \}| ).

    client->view_display( view->stringify( ) ).

  ENDMETHOD.

  METHOD get_quoted_path.

    result = |'{ client->_bind_path( count ) }'|.

  ENDMETHOD.

ENDCLASS.
