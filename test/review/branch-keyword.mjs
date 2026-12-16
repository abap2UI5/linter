/*
 * The IF / CASE keywords the replay keeps its arms by (`ARMS` and the handle
 * frames of runStatements( ) in lib/reconstruct-replay.mjs), read from the first
 * token of each statement of the shared model (branchKeyword( )) instead of
 * a regular expression over the statement's text. From abap2UI5's backlog
 * item linter-reconstructor-onto-abap-model (2026-12-16), the step "the
 * branch reader". See test/review/README.md for the harness.
 *
 * Meant to change nothing: these sections pass before and after, and the
 * corpus snapshots of both are byte-identical (scripts/corpus-snapshot.mjs).
 * What they hold: a property written in two exclusive arms is one write, and
 * a handle two arms leave at different places is dropped after the branch -
 * in every spelling of the keywords, two statements on one line, a CASE
 * nested in an IF, and a statement that only starts with the letters of a
 * keyword (`if_x`, `case_y`) is no branch.
 *
 * One section is a fix and fails on the reader before it: `else-x = 1.` was
 * read as an ELSE (see the section).
 */
const app = (body) => 'CLASS zcl_bk DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_mode TYPE string.\nENDCLASS.\n\n'
  + 'CLASS zcl_bk IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    DATA(page) = view->ele( n = `View` ns = `mvc`\n        )->a( n = `xmlns` v = `sap.m`\n        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n        )->ele( `Page` ).\n'
  + '    page->tag( `Input`\n        )->a( n = `value` v = client->_bind_edit( mv_mode ) ).\n'
  + body + '\n    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource, prepareAbap }) {
  const opts = { render: false, properties: true };
  const dupes = (body) => checkAbapSource(app(body), opts).findings.filter((x) => x.type === 'duplicate-property').map((x) => x.member).join();

  section('branch keywords: exclusive arms are told apart in every spelling', () => {
    for (const [label, body] of [
      ['upper case', '    IF mv_mode = `N`.\n      page->a( n = `type` v = `Number` ).\n    ELSEIF mv_mode = `P`.\n      page->a( n = `type` v = `Password` ).\n    ELSE.\n      page->a( n = `type` v = `Text` ).\n    ENDIF.'],
      ['lower case', '    if mv_mode = `N`.\n      page->a( n = `type` v = `Number` ).\n    elseif mv_mode = `P`.\n      page->a( n = `type` v = `Password` ).\n    else.\n      page->a( n = `type` v = `Text` ).\n    endif.'],
      ['mixed case, CASE / WHEN', '    Case mv_mode.\n      When `N`.\n        page->a( n = `type` v = `Number` ).\n      wHEN OTHERS.\n        page->a( n = `type` v = `Text` ).\n    EndCase.'],
      ['statements on one line', '    IF mv_mode = `N`. page->a( n = `type` v = `Number` ). ELSE. page->a( n = `type` v = `Text` ). ENDIF.'],
      ['a CASE nested in an IF arm', '    IF mv_mode IS INITIAL.\n      page->a( n = `type` v = `Text` ).\n    ELSE.\n      CASE mv_mode.\n        WHEN `N`.\n          page->a( n = `type` v = `Number` ).\n        WHEN OTHERS.\n          page->a( n = `type` v = `Password` ).\n      ENDCASE.\n    ENDIF.'],
    ]) {
      const got = dupes(body);
      assert(got === '', `${label}: one write reaches the control (got "${got}")`);
    }
  });

  section('branch keywords: a name that starts with the letters of a keyword opens no branch', () => {
    const got = dupes('    DATA if_mode TYPE string.\n    DATA case_x TYPE string.\n    if_mode = `a`.\n    page->a( n = `type` v = `Number` ).\n    case_x = `b`.\n    page->a( n = `type` v = `Text` ).');
    assert(got === 'type', `two writes that both run are reported (got "${got}")`);
  });

  /* A defect of the regular expression the first token replaced: `ELSE\b`
   * matched `else-x = 1.`, so the write after it was taken for one in an
   * ELSE arm and the second write of `type` went unreported. */
  section('branch keywords: a component of a structure named like a keyword is no keyword', () => {
    const got = dupes('    DATA: BEGIN OF else, x TYPE i, END OF else.\n    IF mv_mode = `N`.\n      page->a( n = `type` v = `Number` ).\n      else-x = 1.\n      page->a( n = `type` v = `Text` ).\n    ENDIF.');
    assert(got === 'type', `two writes in one arm are reported (got "${got}")`);
  });

  section('branch keywords: a handle two arms leave at different places is dropped, in lower case too', () => {
    const body = '    DATA lo TYPE REF TO z2ui5_cl_ui5_view_builder.\n    if mv_mode = `N`.\n      lo = page->ele( `VBox` ).\n    else.\n      lo = page.\n    endif.\n    lo->tag( `Text` ).';
    const prep = prepareAbap(app(body));
    assert(prep.helperTokens > 0, `what is built on the handle counts as unplaced (helperTokens ${prep.helperTokens})`);
  });
}
