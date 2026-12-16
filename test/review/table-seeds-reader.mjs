/*
 * The table seeds of the derived model - `mt_rows = VALUE #( … )`, the rows a
 * bound table is rendered and judged with - and the derived seeds
 * `mv_sel = mt_rows[ 1 ]-name.` (tableSeeds( ) in lib/reconstruct-model.mjs).
 * From the linter's roadmap entry "The reconstructor's last line readers,
 * onto lib/abap-model.mjs" (2026-12-16). See test/review/README.md for the
 * harness.
 *
 * "Seeds in every spelling" passes before and after the move onto the
 * model; the other sections are fixes of the line reader and fail on main.
 */
const app = (body) => 'CLASS zcl_ts DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    TYPES: BEGIN OF ty_row, name TYPE string, END OF ty_row.\n    DATA mt_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.\n    DATA mv_sel TYPE string.\nENDCLASS.\n\n'
  + 'CLASS zcl_ts IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + body
  + '\n    client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page`\n      )->tag( `Text` )->a( n = `text` v = client->_bind( mv_sel )\n      )->ele( `List` )->a( n = `items` v = client->_bind( mt_rows )\n        )->tag( `StandardListItem` )->a( n = `title` v = `{NAME}` )->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, prepareAbap }) {
  const model = (body) => prepareAbap(app(body)).model;
  const names = (body) => (model(body).MT_ROWS ?? []).map((r) => r.NAME).join();

  section('table seeds: seeds in every spelling', () => {
    for (const [label, body, want] of [
      ['VALUE #( )', '    mt_rows = VALUE #( ( name = `A` ) ( name = `B` ) ).', 'A,B'],
      ['me->, upper case, a type', '    ME->MT_ROWS = VALUE ZTT_ROWS( ( NAME = `A` ) ).', 'A'],
      ['the last one wins', '    mt_rows = VALUE #( ( name = `A` ) ).\n    mt_rows = VALUE #( ( name = `B` ) ).', 'B'],
      ['an empty constructor seeds nothing', '    mt_rows = VALUE #( ( name = `A` ) ).\n    mt_rows = VALUE #( ).', 'A'],
    ]) {
      const got = names(body);
      assert(got === want, `${label}: rows ${want} (got ${got})`);
    }
    const sel = model('    mt_rows = VALUE #( ( name = `A` ) ).\n    mv_sel = me->mt_rows[ 1 ]-name.').MV_SEL;
    assert(sel === 'A', `a derived seed reads the row (got ${JSON.stringify(sel)})`);
  });

  section('table seeds: a line inside another statement is no seed', () => {
    let got = names('    mt_rows = VALUE #( ( name = `A` ) ).\n    zcl_x=>fill(\n      mt_rows = VALUE #( ( name = `X` ) ) ).');
    assert(got === 'A', `a named argument does not replace the seed (got ${got})`);
    const sel = model('    mt_rows = VALUE #( ( name = `A` ) ).\n    CALL METHOD zcl_x=>run\n      EXPORTING\n        mv_sel = mt_rows[ 1 ]-name.').MV_SEL;
    assert(sel === '', `a parameter is no derived seed (got ${JSON.stringify(sel)})`);
  });

  section('table seeds: a seed behind another statement on its line is one', () => {
    const got = names('    IF client IS BOUND. mt_rows = VALUE #( ( name = `A` ) ). ENDIF.');
    assert(got === 'A', `a table seed (got ${got})`);
    const sel = model('    mt_rows = VALUE #( ( name = `A` ) ).\n    IF client IS BOUND. mv_sel = mt_rows[ 1 ]-name. ENDIF.').MV_SEL;
    assert(sel === 'A', `a derived seed (got ${JSON.stringify(sel)})`);
  });
}
