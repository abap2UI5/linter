/*
 * --fix leaves what stands AROUND a finding as it was: the comments between
 * two folded blocks, the argument lines under a call that is moved, and the
 * statements behind a chain whose parens do not close. Found by running every
 * fix over the suite's own sources with comments and line breaks put in.
 */
import { applyFixes, matchLineEndings } from '../../lib/fix.mjs';

export default function ({ section, assert, checkAbapSource }) {
  const app = (body) => `CLASS zcl_keep DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mv_a TYPE string.
ENDCLASS.

CLASS zcl_keep IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
${body}
  ENDMETHOD.
ENDCLASS.
`;
  const rules = { 'chain-house-layout': 'warning', 'crlf-line-ending': false };
  const found = (src, id) => checkAbapSource(src, { render: false, rules }).findings.filter((x) => x.type === id);
  const fix = (src, id) => applyFixes(src, matchLineEndings(found(src, id), src)).output;

  section('separate-lifecycle-ifs: the fix keeps the comments between the blocks', () => {
    const blocks = app(`    IF client->check_on_init( ).
      client->view_display( \`<x/>\` ).
    ENDIF. " first's done

    " the events
    " of the page
    IF client->check_on_event( \`GO\` ).
      mv_a = \`x\`.
    ENDIF.
* old style
    IF client->check_on_event( \`GO2\` ).
      mv_a = \`x\`.
    ENDIF.

    IF client->check_on_event( \`GO3\` ).
      mv_a = \`x\`.
    ENDIF.`);
    const want = app(`    IF client->check_on_init( ).
      client->view_display( \`<x/>\` ).
    " first's done

    " the events
    " of the page
    ELSEIF client->check_on_event( \`GO\` ).
      mv_a = \`x\`.
* old style
    ELSEIF client->check_on_event( \`GO2\` ).
      mv_a = \`x\`.
    ELSEIF client->check_on_event( \`GO3\` ).
      mv_a = \`x\`.
    ENDIF.`);
    const id = 'separate-lifecycle-ifs';
    assert(fix(blocks, id) === want, `every comment stays, above its ELSEIF\n${fix(blocks, id)}`);
    const crlf = (s) => s.replace(/\n/g, '\r\n');
    assert(fix(crlf(blocks), id) === crlf(want), 'and a CRLF class stays CRLF');

    // the ENDIF shares its line: no line of its own to give up, so no fix
    const shared = app(`    IF client->check_on_init( ).
      client->view_display( \`<x/>\` ). ENDIF. " done
    IF client->check_on_event( \`GO\` ).
      mv_a = \`x\`.
    ENDIF.`);
    const [one] = found(shared, id);
    assert(one && !one.fixes, 'an ENDIF behind other code, with a comment after it: reported without a fix');
  });

  const head = `    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = \`View\` ns = \`mvc\`
        )->a( n = \`xmlns\` v = \`sap.m\`
        )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\` ).
`;
  const tail = '\n    client->view_display( view->stringify( ) ).';

  section('chain-house-layout: the fix keeps an argument list inside its call', () => {
    const id = 'chain-house-layout';
    const src = app(`${head}    view->tag( \`Button\` )->a( n = \`text\` v = \`Go\` )->a( n = \`press\` v = client->_event(
      val = \`GO\`
      arg = CONV string( 2
        * lines( mt_a ) ) ) )->tag( \`Input\` )->a( n = \`value\` v = client->_bind( mv_a ) ).${tail}`);
    const out = fix(src, id);
    assert(out.includes(`
        )->a( n = \`press\` v = client->_event(
            val = \`GO\`
            arg = CONV string( 2
              * lines( mt_a ) ) )
        )->tag( \`Input\`
`), `the arguments go one step inside the call, aligned with each other\n${out}`);
    assert(!/^(?:val|arg|\*)/m.test(out), 'none of them reaches column 1, where a `*` is a comment');
    assert(!found(out, id).length, 'and the result is the house layout');

    // arguments aligned under the call keep their alignment, as before
    const under = app(`${head}    view->tag( \`Button\` )->a( n = \`press\` v = client->_event( val = \`GO\`
                                                                 arg = mv_a )
        )->tag( \`Text\` ).${tail}`);
    const lines = fix(under, id).split('\n');
    const at = lines.findIndex((l) => l.includes('val = `GO`'));
    assert(lines[at].indexOf('val =') - lines[at + 1].indexOf('arg =')
      === 'x'.length * (under.split('\n').find((l) => l.includes('val =')).indexOf('val =') - 65),
    `an aligned argument moves with its call\n${lines.slice(at, at + 2).join('\n')}`);
  });

  section('chain-house-layout: a chain whose parens do not close is not rewritten', () => {
    const src = app(`${head}    view->ele( \`Page\`
        )->ele( \`Shell\` )->ele( \`Panel\` )
        )->tag( \`Text\` )->a( n = \`text\` v = \`x\` ).${tail}`);
    const out = fix(src, 'chain-house-layout');
    const [one] = found(src, 'chain-house-layout');
    assert(one && !one.fixes && /do not close/.test(one.message), `reported without a fix (${one?.message})`);
    assert(out === src, `the statements behind it stay where they are\n${out}`);
  });
}
