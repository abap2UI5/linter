import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'data-reference-to-local',
  summary: 'an app attribute given a data reference to a variable of the method — `mr_data = REF #( lt_result )`',
  detail: 'It looks like a way to share a table with the view without copying it into a public attribute, and it has been proposed as one. But `lt_result` lives on the method\'s stack: the reference is a *stack reference*, and once the method returns it is invalid — `IS BOUND` is false and a dereference dumps. abap2UI5 writes the app into the draft after the roundtrip and reads it back for the next one, and a reference to a variable that no longer exists is nothing it can carry: at best a copy comes back, never the data the method meant to share. Reported: in an app class (also one by inheritance), an attribute — `DATA` or `CLASS-DATA`, written with or without `me->`, or a component of one — assigned `REF #( x )`, `REF type( x )` or `GET REFERENCE OF x INTO …`, where `x` (or the table `x[ … ]`, or the component `x-comp`) is a `DATA` declaration or an inline `DATA( )` / `FINAL( )` of the same method, a parameter passed **by value** (`VALUE( x )`, every RETURNING parameter), or a field symbol whose every `ASSIGN` / `LOOP AT … ASSIGNING` / `READ TABLE … ASSIGNING` points into such a variable. Not reported: a reference to another attribute (aliasing two attributes is supported), `STATICS` (they outlive the call), a parameter passed by reference (the caller\'s data, an attribute as often as a local), and `NEW #( )` / `CREATE DATA`, which create the data on the heap. A warning: a method that clears the attribute again before it returns is correct, and the linter does not follow the flow that far.',
  example: `PUBLIC SECTION.
  DATA mr_data TYPE REF TO data.
METHOD load.
  SELECT * FROM t000 INTO TABLE @DATA(lt_result).
  mr_data = REF #( lt_result ).   " invalid once load( ) returns
ENDMETHOD.`,
  remedy: `PUBLIC SECTION.
  DATA mr_data TYPE REF TO data.
  DATA mt_result TYPE STANDARD TABLE OF t000 WITH EMPTY KEY.
METHOD load.
  SELECT * FROM t000 INTO TABLE @mt_result.   " the attribute holds the data
  mr_data = REF #( mt_result ).
ENDMETHOD.`,
});
