/*
 * An attribute declared in a spelling the reader did not know, or shadowed
 * (2027-01).
 *
 * parseData( ) matched each DATA against a list of spellings. One that was
 * not on it was a bound variable "with no DATA declaration", mocked as a
 * string: every component below it was unknown-binding-path, and a start
 * value lost. Missing were a component's type (`TYPE ty_s_screen-head`), a
 * `LIKE` of a CONSTANTS structure, `title(40) TYPE c`, and a constant behind
 * LENGTH or VALUE.
 *
 * And the LAST declaration of a name won, so a local of a helper method
 * (`DATA rows TYPE string.`) replaced the public table `rows`: an
 * ERROR, "{/ROWS} is a single value, not a table", on a class that works.
 *
 * A `ty_` type was taken for a scalar whenever the class does not declare it
 * (a subclass using its superclass's types) - unknown is not missing.
 *
 * Fixture: test/fixtures/attributedeclarations.clas.abap. See
 * test/review/README.md for the harness.
 */
import fs from 'node:fs';
import { declaredVars } from '../../lib/reconstruct-model.mjs';

export default async function ({ section, assert, f, checkAbapSource, prepareAbap }) {
  const src = fs.readFileSync(f('attributedeclarations.clas.abap'), 'utf8');

  section('attribute declarations: only the fields that are not there are reported', () => {
    const result = checkAbapSource(src, { render: false });
    const got = result.findings.filter((x) => /^(unknown-binding-path|non-table-bound-to-aggregation|collection-bound-to-property)$/.test(x.type)).map((x) => x.value);
    assert(got.join() === '/HEAD/NOPE1,/LINE/NOPE2,/DEFAULTS/NOPE3,NOPE4', `four (${got.join(' | ') || 'none'})`);
    assert(!result.notes.some((n) => /no DATA declaration/.test(n.text ?? n)), `every attribute is declared (${result.notes.map((n) => n.text ?? n).join(' | ')})`);
  });

  section('attribute declarations: the start value of the render model', () => {
    const { model } = prepareAbap(src);
    assert(model.STATE === 'Success', `a constant of the class is its value (${JSON.stringify(model.STATE)})`);
    assert(!('STATE_FAR' in model), `one of another class is unknown: the control keeps its default (${JSON.stringify(model.STATE_FAR)})`);
    assert(model.CODE === '', `no VALUE: initial (${JSON.stringify(model.CODE)})`);
  });

  section('declaredVars: every spelling of a type, a length and a value', () => {
    const decl = (body) => {
      const { vars } = declaredVars(`CLASS zcl_x DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    TYPES: BEGIN OF ty_s, a TYPE i, t TYPE STANDARD TABLE OF string WITH EMPTY KEY, END OF ty_s.\n    CONSTANTS c_x TYPE string VALUE \`x\`.\n${body}\nENDCLASS.\n`);
      const v = vars.get('x');
      return v ? `${v.kind}:${v.borrowed ? '?' : v.type}${v.value ? `=${v.value}` : ''}${v.runtime ? '=?' : ''}` : 'undeclared';
    };
    const cases = [
      ['DATA x(10) TYPE c.', 'scalar:c'],
      ['DATA x TYPE c LENGTH c_len.', 'scalar:c'],
      ["DATA x TYPE p LENGTH 8 DECIMALS 2 VALUE '1.50'.", "scalar:p='1.50'"],
      ['DATA x TYPE string VALUE c_x READ-ONLY.', 'scalar:string=`x`'],
      ['DATA x TYPE string VALUE zif_y=>c_x.', 'scalar:string=?'],
      ['DATA x TYPE string VALUE IS INITIAL.', 'scalar:string'],
      ['DATA x TYPE ty_s-a.', 'scalar:i'],
      ['DATA x TYPE ty_s-t.', 'table:standard table of string'],
      ['DATA x TYPE mara-matnr.', 'scalar:mara-matnr'],
      ['DATA x TYPE STANDARD TABLE OF ty_s INITIAL SIZE 10.', 'table:ty_s'],
      ['DATA x TYPE HASHED TABLE OF REF TO zcl_y WITH UNIQUE KEY table_line.', 'table:ref to zcl_y'],
      ['DATA x TYPE REF TO data.', 'undeclared'],
      ['DATA:\n  y TYPE i ##NEEDED, x\n  TYPE\n  string ##NO_TEXT.', 'scalar:string'],
      ['DATA x TYPE ty_s.\nENDCLASS.\nCLASS zcl_x IMPLEMENTATION.\nMETHOD m.\nDATA x TYPE string.\nENDMETHOD.', 'scalar:ty_s'],
    ];
    const wrong = cases.filter(([body, want]) => decl(body) !== want).map(([body, want]) => `${body} -> ${decl(body)}, expected ${want}`);
    assert(wrong.length === 0, wrong.join('\n') || 'all');
  });
}
