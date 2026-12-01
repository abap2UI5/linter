import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'builder-call-raises',
  summary: 'a builder call `z2ui5_cl_ui5_view_builder` refuses at run time',
  detail: 'The view builder checks what it is handed and raises `z2ui5_cx_ui5_util_error` — in `main( )`, before a view exists, so the app answers with an error instead of a screen. Five calls are refused: `a( n = … )` with none of `v`, `b` and `t` (it would render `visible=""`); `a( )` with more than one of them (an EMPTY `v` beside `b` or `t` is tolerated, so `v` counts only where it is a literal with content or a `client->` call — a variable may be empty and is not judged); a namespace prefix that carries a colon (`ns = `core:``, the builder writes the colon); a prefixed element name beside `ns` (`n = `core:Icon` ns = `core``); and an element name no XML parser reads (empty, a first character that is a digit, `.`, `-` or `:`, a trailing or second colon, any other character). Only names and prefixes the source spells out are judged.',
  example: `view->tag( \`Button\`
    )->a( n = \`enabled\` v = \`true\` b = mv_enabled   " two of v, b and t
    )->a( n = \`visible\` ).                           " none of them`,
  remedy: `view->tag( \`Button\`
    )->a( n = \`enabled\` b = mv_enabled
    )->a( n = \`visible\` b = abap_true ).`,
});
