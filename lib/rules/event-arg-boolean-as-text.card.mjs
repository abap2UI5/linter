import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'event-arg-boolean-as-text',
  summary: 'a boolean event parameter sent as an argument and compared in the handler with the text `true` / `false`',
  detail: 'An event argument written `${$parameters>/collapsed}` sends the value of the event parameter as the browser has it. For a parameter the control declares `boolean` that is a JSON `true` or `false`, and abap2UI5 hands a boolean argument to the app as an **ABAP flag**: `X` or empty. So ``client->get_event_arg( 1 ) = `true` `` is never true and ``= `false` `` never either — the branch is dead whatever the user does, and nothing fails to say so. A user found exactly this in a live demo: a tree node that always said "Opened". Judged where the source shows every link: the event attribute of a control whose metadata types the parameter `boolean` (the UI5 snapshot, and the abap2UI5 custom controls), the argument at that index is exactly `${$parameters>/name}` (a literal row of `t_arg`, or `arg`, which comes behind the rows), the event name is a literal, and the comparison — `=`, `<>`, `EQ`, `NE`, either side, any quote, any case — stands in that event\'s handler branch (`WHEN`, `check_on_event( )`) with a literal index (none is 1). A string parameter, an expression around the parameter (`${$parameters>/collapsed} ? \'collapsed\' : \'expanded\'`, which sends a string token and is the idiom that reads the same everywhere), a `$source>` value and a comparison with `abap_true` / `\'X\'` are not judged. An error, like `event-arg-out-of-range`: the value read is certainly not the one meant.',
  example: `view->tag( \`Panel\`
    )->a( n = \`expand\` v = client->_event( val = \`TOGGLE\` arg = \`\${$parameters>/expand}\` ) ).
CASE client->get_event( ).
  WHEN \`TOGGLE\`.
    mv_state = COND #( WHEN client->get_event_arg( ) = \`true\` THEN \`Folded\` ELSE \`Opened\` ).   " always Opened
ENDCASE.`,
  remedy: `view->tag( \`Panel\`
    )->a( n = \`expand\` v = client->_event( val = \`TOGGLE\` arg = \`\${$parameters>/expand}\` ) ).
CASE client->get_event( ).
  WHEN \`TOGGLE\`.
    mv_state = COND #( WHEN client->get_event_arg( ) = abap_true THEN \`Folded\` ELSE \`Opened\` ).
ENDCASE.`,
  fixNote: 'The literal is replaced: `` `true` `` becomes `abap_true`, `` `false` `` becomes `abap_false` (the flag is `X` or empty, and an empty string equals `abap_false`).',
});
