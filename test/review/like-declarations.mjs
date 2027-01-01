/*
 * A declaration that BORROWS its type (2027-01):
 *
 *   DATA ms_row  LIKE LINE OF mt_rows.       DATA ms_row TYPE LINE OF ty_rows.
 *   DATA mv_name LIKE ms_screen-title.       DATA mt_sel LIKE STANDARD TABLE OF ms_row WITH EMPTY KEY.
 *
 * parseData( ) read `TYPE …` and the plain `LIKE a`, and nothing else - so
 * each of these was a bound variable "with no DATA declaration", mocked as a
 * string. A work area declared the ordinary way, `LIKE LINE OF` its table,
 * then had every field bound to an Input reported as unknown-binding-path
 * ("the model has no such path (silently empty)") on code that is right, and
 * a table declared `LIKE TABLE OF` had no rows to judge a template against.
 *
 * Now the lender is followed: the row of a table (by the data object or by
 * the type), a component of a structure, a table of a data object's type. A
 * field that is not there is still reported - which it could not be before,
 * lost among the false ones - and a lender this source does not show is a
 * declared variable of unknown shape: no path below it is judged.
 *
 * Fixture: test/fixtures/likedeclarations.clas.abap. See
 * test/review/README.md for the harness.
 */
import fs from 'fs';
import { declaredVars } from '../../lib/reconstruct-model.mjs';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('likedeclarations.clas.abap'), 'utf8');
  const result = checkAbapSource(src, { render: false });
  const paths = result.findings.filter((x) => x.type === 'unknown-binding-path');
  const show = () => paths.map((x) => `${x.line}:${x.value}`).join(' | ') || 'none';

  section('LIKE / LINE OF declarations: the fields of the borrowed type are known', () => {
    assert(!result.notes.some((n) => /has no DATA declaration/.test(n.text ?? n)), `no bound variable is "undeclared" (${result.notes.map((n) => n.text ?? n).join(' | ')})`);
    assert(!paths.some((x) => /NAME$/.test(x.value)), `a field the row has is not reported (${show()})`);
    assert(!paths.some((x) => /FOREIGN/.test(x.value)), `a lender the source does not show: nothing below it is judged (${show()})`);
    assert(!paths.some((x) => /MV_LIKE_TITLE/.test(x.value)), `LIKE a component that is a scalar (${show()})`);
  });

  section('LIKE / LINE OF declarations: a field the borrowed type does not have is reported', () => {
    for (const [field, how] of [
      ['/MS_LIKE_LINE/NOPE1', 'LIKE LINE OF a table'],
      ['/MS_LINE_OF/NOPE2', 'TYPE LINE OF a table type'],
      ['/MS_LIKE_SEL/NOPE3', 'LIKE a component that is a structure'],
      ['NOPE4', 'a row of LIKE STANDARD TABLE OF … WITH EMPTY KEY'],
      ['NOPE5', 'a row of LIKE TABLE OF a component'],
    ]) {
      assert(paths.some((x) => x.value === field), `${how}: ${field} (${show()})`);
    }
    assert(paths.length === 5, `and nothing else (${show()})`);
  });

  section('LIKE / LINE OF declarations: what else reads the declaration sees it', () => {
    // READ-ONLY behind LIKE LINE OF: the attribute is declared, so the rule that asks finds it
    const ro = result.findings.filter((x) => x.type === 'binding-to-read-only');
    assert(ro.length === 1 && /ms_like_inline/.test(ro[0].message), `binding-to-read-only reads it (${ro.map((x) => x.message).join(' | ')})`);
  });

  section('declaredVars: each borrowed spelling, and the ones that stay unknown', () => {
    const decl = (body) => {
      const content = `CLASS zcl_x DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    TYPES: BEGIN OF ty_row,\n             id TYPE i,\n             name TYPE string,\n           END OF ty_row.\n    TYPES ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.\n    TYPES: BEGIN OF ty_screen,\n             title TYPE string,\n             sel TYPE ty_row,\n             rows TYPE ty_rows,\n           END OF ty_screen.\n    DATA ms_screen TYPE ty_screen.\n    DATA mt_rows TYPE ty_rows.\n    DATA mt_names TYPE STANDARD TABLE OF string WITH EMPTY KEY.\n    ${body}\nENDCLASS.\nCLASS zcl_x IMPLEMENTATION.\nENDCLASS.\n`;
      const { vars } = declaredVars(content);
      const v = vars.get('x');
      return v ? `${v.kind}:${v.borrowed ? '?' : v.type}` : 'undeclared';
    };
    const cases = [
      ['DATA x LIKE LINE OF mt_rows.', 'scalar:ty_row'],
      ['DATA x LIKE LINE OF mt_names.', 'scalar:string'],
      ['DATA x TYPE LINE OF ty_rows.', 'scalar:ty_row'],
      ['DATA x LIKE ms_screen-title.', 'scalar:string'],
      ['DATA x LIKE ms_screen-sel.', 'scalar:ty_row'],
      ['DATA x LIKE ms_screen-sel-name READ-ONLY.', 'scalar:string'],
      ['DATA x LIKE ms_screen-rows.', 'table:ty_rows'],
      ['DATA x LIKE TABLE OF ms_screen.', 'table:ty_screen'],
      ['DATA x LIKE SORTED TABLE OF ms_screen-sel WITH UNIQUE KEY id.', 'table:ty_row'],
      ['CLASS-DATA x LIKE LINE OF mt_rows.', 'scalar:ty_row'],
      // unknown is not missing: declared, and of no type this source shows
      ['DATA x LIKE LINE OF mt_nowhere.', 'scalar:?'],
      ['DATA x TYPE LINE OF ztt_ddic.', 'scalar:?'],
      ['DATA x LIKE ms_screen-nope.', 'scalar:?'],
      ['DATA x LIKE LINE OF ms_screen.', 'scalar:?'],
      ['DATA x LIKE zcl_other=>gs_row-name.', 'undeclared'],
    ];
    const wrong = cases.filter(([body, want]) => decl(body) !== want).map(([body, want]) => `${body} -> ${decl(body)}, expected ${want}`);
    assert(wrong.length === 0, `every spelling resolves to the lender's type, or stays unknown (${wrong.join(' | ') || 'all'})`);
  });
}
