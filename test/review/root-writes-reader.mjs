/*
 * The assignment reader of parseRootWrites( ) (lib/reconstruct-model.mjs) on the
 * shared model's statements - from abap2UI5's backlog item
 * linter-reconstructor-onto-abap-model (2026-12-10), its first reader step.
 * See test/review/README.md for the harness.
 *
 * A refactoring meant to change nothing: these sections pass on the reader
 * as it was (a regular expression over splitStatements( )) and on the one
 * that reads the tokens of lib/abap-model.mjs, and the corpus snapshots of
 * both are byte-identical (scripts/corpus-snapshot.mjs).
 */
const app = (body) => 'CLASS zcl_rw DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    DATA: mv_a TYPE string, mv_b TYPE string, mv_c TYPE string, mv_d TYPE string, mv_e TYPE string,\n'
  + '          mv_i TYPE string, mv_j TYPE string, mv_k TYPE string, mv_n TYPE i, value TYPE string.\n'
  + '    DATA ls_s TYPE zs_x.\n    DATA lo TYPE REF TO object.\n'
  + 'ENDCLASS.\n\nCLASS zcl_rw IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + body
  + '\n    client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` )->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  const writes = (body) => prepareAbap(app(body)).rootWrites ?? new Map();
  const fact = (w, name) => (w.has(name) ? (w.get(name).allPlainText ? 'plain' : 'other') : 'none');

  section('root writes: the assignments read as writes of a name', () => {
    const w = writes([
      '    mv_a = `n/a`.',
      '    me->mv_b = `unknown`.',
      '    ME->mv_c = `x`.',
      '    mv_d = ``.',
      '    mv_e = |{ mv_a }|.',
      '    mv_i =\n      `spans lines`.',
      '    MV_N = 1.',
      '    mv_k = `x` ##NO_TEXT.',
    ].join('\n'));
    const got = ['MV_A', 'MV_B', 'MV_C', 'MV_D', 'MV_E', 'MV_I', 'MV_N', 'MV_K'].map((n) => `${n}:${fact(w, n)}`).join(' ');
    assert(got === 'MV_A:plain MV_B:plain MV_C:plain MV_D:other MV_E:other MV_I:plain MV_N:other MV_K:other', got);
  });

  section('root writes: what is no write of a name', () => {
    const w = writes([
      '    ls_s-f = `x`.',
      '    DATA(mv_f) = `x`.',
      '    lo ?= lo.',
      '    mv_n += 1.',
      '    value = `x`.',
      '    me -> mv_j = `x`.',
      '    mv_j = `y`.',
    ].join('\n'));
    const got = ['LS_S', 'LS_S-F', 'MV_F', 'LO', 'MV_N', 'VALUE'].map((n) => `${n}:${fact(w, n)}`).join(' ');
    assert(got === 'LS_S:none LS_S-F:none MV_F:none LO:none MV_N:none VALUE:none', got);
    // `me -> x` with blanks is not the `me->` the reader knows; the plain write after it is
    assert(fact(w, 'MV_J') === 'plain', `the plain write of mv_j (${fact(w, 'MV_J')})`);
  });
}
