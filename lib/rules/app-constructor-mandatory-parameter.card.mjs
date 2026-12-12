import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'app-constructor-mandatory-parameter',
  summary: 'an app class whose constructor has a mandatory IMPORTING parameter — started from the URL, it dumps',
  detail: 'abap2UI5 creates an app it is asked to start by name — `?app_start=<class>` in the URL, a launchpad tile\'s startup parameter, a hash route — with `CREATE OBJECT result TYPE (name)`, and passes nothing. A constructor that declares an IMPORTING parameter without `OPTIONAL` or `DEFAULT` cannot be called that way: the start ends in `APP_START_ERROR … CX_SY_DYN_CALL_PARAM_MISSING: Call of the method CONSTRUCTOR … failed; the mandatory parameter … was not filled`. The compiler cannot see it, because the call is dynamic, and a green CI says nothing about it; a consumer app met it as three production dumps after somebody opened the app directly. Judged on the class that makes the source an app — the one with `INTERFACES z2ui5_if_app`, or one that inherits it from a base app class of the run. A class without a constructor of its own is not judged, nor one whose every IMPORTING parameter is OPTIONAL or has a DEFAULT. **A legitimate exception:** an app that is only ever the target of `client->nav_app_call( NEW zcl_detail( key ) )` is created by its caller with the parameter, and is never meant to be started from the URL. Such a class says so where the parameter is declared — `" abap2ui5lint-disable-next-line app-constructor-mandatory-parameter` — and the waiver documents the decision for the next reader. A warning, because the source cannot tell the two apart.',
  example: `CLASS zcl_detail DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    METHODS constructor IMPORTING workplace TYPE clike.   " ?app_start=zcl_detail dumps
ENDCLASS.`,
  remedy: `CLASS zcl_detail DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    METHODS constructor IMPORTING workplace TYPE clike OPTIONAL.
ENDCLASS.
" …
METHOD z2ui5_if_app~main.
  IF mv_workplace IS INITIAL.
    client->nav_app_leave( NEW zcl_start( ) ).   " started directly: go where a workplace is chosen
    RETURN.
  ENDIF.`,
});
