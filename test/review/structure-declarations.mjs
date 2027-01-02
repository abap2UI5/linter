/*
 * A structure in every spelling ABAP has for one (2027-01).
 *
 * parseTypes( ) read structures with two patterns - a chain, or one statement
 * per component - and its components with a list of spellings. What was in
 * neither was DROPPED, and a dropped component is no gap in the model but a
 * false statement about it: `{STREET}` was "the rows of {/ORDERS} have no such
 * field (silently empty)" on a field the class declares. Eighteen of sixty
 * legal declarations written for it did that; the ones an ordinary class has:
 *
 *   TYPES: BEGIN OF ty_row, id TYPE string.       an include in a chain - it
 *            INCLUDE TYPE ty_s_address.           cannot stand IN one, so this
 *   TYPES:   note TYPE string, END OF ty_row.     is how they are written
 *   INCLUDE TYPE ty_a AS grp RENAMING WITH SUFFIX _x.
 *   INCLUDE TYPE zcl_x=>ty_s.                     qualified, or /ns/name
 *   changed LIKE sy-datum,                        LIKE in a component
 *   unit TYPE c LENGTH c_length,                  a constant as the length
 *   status TYPE string VALUE c_open ##NO_TEXT,    or as the value, a pragma
 *   delivery TYPE LINE OF ty_t_addresses,         a part of another type
 *
 * Now one reader goes over the statements and tokens of lib/abap-model.mjs.
 * The corpora (samples-controls, abap2UI5) are byte-identical before and after.
 *
 * Fixture: test/fixtures/structuredeclarations.clas.abap. See
 * test/review/README.md for the harness.
 */
import fs from 'node:fs';
import { declaredTypesOf } from '../../lib/reconstruct.mjs';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('structuredeclarations.clas.abap'), 'utf8');

  section('structure declarations: a declared field is never "no such field"', () => {
    const paths = checkAbapSource(src, { render: false }).findings.filter((x) => x.type === 'unknown-binding-path').map((x) => x.value);
    const want = ['STREET_NOPE1', 'DELIVERY/NOPE2', 'LOCAL_ONLY', '/FILTER/NOPE3'];
    for (const w of want) assert(paths.includes(w), `a field that is not there is reported: ${w} (${paths.join(' | ') || 'none'})`);
    assert(paths.length === want.length, `and nothing else (${paths.join(' | ') || 'none'})`);
  });

  section('structure declarations: the fields each spelling gives', () => {
    const fields = (body, name = 'ty_s') => {
      const t = declaredTypesOf(`CLASS zcl_x DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    TYPES: BEGIN OF ty_b, k TYPE i, v TYPE string, END OF ty_b, ty_t TYPE STANDARD TABLE OF ty_b WITH EMPTY KEY.\n${body}\nENDCLASS.\n`);
      const s = t.structs.get(name);
      return s ? s.map((x) => `${x.name}:${x.type}`).join() + (t.open.has(name) ? ',...' : '') : 'no structure';
    };
    const cases = [
      ['TYPES: BEGIN OF ty_s, a TYPE i. INCLUDE TYPE ty_b. TYPES: z TYPE i, END OF ty_s.', 'a:i,k:i,v:string,z:i'],
      ['TYPES BEGIN OF ty_s.\nINCLUDE TYPE ty_b AS g RENAMING WITH SUFFIX _1.\nINCLUDE TYPE ty_b AS h.\nTYPES END OF ty_s.', 'k_1:i,v_1:string,k:i,v:string'],
      ['TYPES BEGIN OF ty_s.\nINCLUDE TYPE later.\nTYPES END OF ty_s.\nTYPES later TYPE ty_b.', 'k:i,v:string'],
      // what the source does not show leaves the structure open
      ['TYPES: BEGIN OF ty_s. INCLUDE TYPE zcl_y=>ty_s. TYPES: z TYPE i, END OF ty_s.', 'z:i,...'],
      ['TYPES BEGIN OF ty_s.\nINCLUDE STRUCTURE /abc/s_x.\nTYPES END OF ty_s.', ',...'],
      ['TYPES: BEGIN OF ty_s, a LIKE sy-datum, b TYPE ty_b-v, c TYPE LINE OF ty_t, d TYPE ty_b-nope, END OF ty_s.', 'a:like sy-datum,b:string,c:ty_b,d:ty_b-nope'],
      ['TYPES: BEGIN OF ty_s, a(3) TYPE c, b TYPE p LENGTH 8 DECIMALS 2, c TYPE c LENGTH lc_n, %cid TYPE string, END OF ty_s.', 'a:c,b:p,c:c,%cid:string'],
      ['TYPES: BEGIN OF ty_s, value TYPE string, length TYPE length, type TYPE i, include TYPE i, END OF ty_s.', 'value:string,length:length,type:i,include:i'],
      ['TYPES: BEGIN OF ty_s, t TYPE SORTED TABLE OF ty_b WITH UNIQUE KEY k, r TYPE REF TO data, END OF ty_s.', 't:sorted table of ty_b,r:ref to data'],
      ['TYPES BEGIN OF ty_s.\nTYPES a TYPE\n  string.\nTYPES END OF ty_s.', 'a:string'],
      // an enumeration is no structure, and what follows it is read
      ['TYPES: BEGIN OF ENUM ty_e, one, two, END OF ENUM ty_e. TYPES: BEGIN OF ty_s, e TYPE ty_e, END OF ty_s.', 'e:ty_e'],
      // never closed: it ends with its class
      ['TYPES: BEGIN OF ty_s, a TYPE i.', 'a:i'],
    ];
    const wrong = cases.filter(([body, want]) => fields(body) !== want).map(([body, want]) => `${body} -> ${fields(body)}, expected ${want}`);
    assert(wrong.length === 0, wrong.join('\n') || 'all');
  });
}
