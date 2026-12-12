/*
 * enum-binding-no-fallback on a table whose every row sets the field.
 * Added 2026-12-12.
 *
 * The occasion: on an agent-written board app the rule reported
 * `sap.f.Avatar backgroundColor … binds the row field AVATAR_COLOR with no
 * fallback — an initial cell ships "" … the whole view fails to render`,
 * while the class set the colour on every card it wrote (a work area filled
 * in a loop, an inline row inserted at an index). The agent called it "the
 * known false alarm" and moved on: a rule people learn to step over is worse
 * than none. The rule now reads every write to the table the class shows
 * (rowFieldAlwaysSet( ), lib/abap-helpers.mjs) and stays silent when each one
 * sets the field to a non-initial literal or to a COND/SWITCH whose every
 * branch is one, and nothing the class cannot see fills it. And its message
 * no longer asserts the failure: "if a row leaves it initial, …".
 */
import fs from 'fs';

export default async function ({ section, assert, f, checkAbapSource }) {
  const SRC = fs.readFileSync(f('enumfallbackfilled.clas.abap'), 'utf8');
  const EN = 'enum-binding-no-fallback';
  const of = (src) => checkAbapSource(src, { render: false, minUi5: '1.71' }).findings.filter((x) => x.type === EN);
  const swap = (from, to) => {
    assert(SRC.includes(from), `the fixture carries ${from.trim().slice(0, 60)}`);
    return SRC.replace(from, to);
  };

  section('enum-binding-no-fallback: silent when every row the class writes sets the field', () => {
    const got = checkAbapSource(SRC, { render: false, minUi5: '1.71' }).findings;
    assert(!got.some((x) => x.type === EN), `a work area in a loop, a cursor fix-up and an inline INSERT … INDEX, each with the colour (${got.map((x) => x.type).join() || 'none'})`);
    assert(!got.some((x) => x.type === 'enum-field-unset-on-insert'), 'and no other row rule speaks either');
    // a FOR comprehension and a table constructor whose rows set it
    const ctor = swap('    DATA ls_card TYPE ty_card.\n    DO 3 TIMES.', '    mt_cards = VALUE #( FOR i = 1 UNTIL i > 3 ( id = i title = `x` avatar_color = `Accent1` ) ).\n    DATA ls_card TYPE ty_card.\n    DO 3 TIMES.');
    assert(of(ctor).length === 0, 'a FOR comprehension whose row sets it');
    const nested = swap('ELSE `Accent10` )', 'ELSE COND #( WHEN 1 = 2 THEN `Accent11` ELSE `Accent12` ) )');
    assert(of(nested).length === 0, 'a COND in the ELSE of a COND, every branch a literal');
  });

  section('enum-binding-no-fallback: a write that can leave the field initial brings the finding back', () => {
    const back = (label, src) => {
      const found = of(src);
      assert(found.length === 1 && found[0].value === 'AVATAR_COLOR', `${label} (${found.length})`);
      return found[0];
    };
    const first = back('a COND without ELSE', swap(' ELSE `Accent10` )', ' )'));
    assert(/no fallback — if a row leaves it initial, the cell ships "", which is no sap\.m\.AvatarColor: validateProperty throws/.test(first.message),
      `the message says IF, not that it fails (${first.message})`);
    back('an empty literal', swap('ELSE `Accent10`', 'ELSE ``'));
    back('a variable in the work area', swap('ELSE `Accent3` ).', 'ELSE ls_card-title ).'));
    back('the colour set only in an IF', swap("      ls_card-avatar_color = SWITCH #( sy-index WHEN 1 THEN `Accent1` WHEN 2 THEN `Accent2` ELSE `Accent3` ).\n",
      "      IF sy-index = 1.\n        ls_card-avatar_color = `Accent1`.\n      ENDIF.\n"));
    back('the work area cleared after the colour', swap('      APPEND ls_card TO mt_cards.\n', '      CLEAR ls_card.\n      APPEND ls_card TO mt_cards.\n'));
    back('a cursor write of a variable', swap('      <card>-avatar_color = `Accent6`.', '      <card>-avatar_color = <card>-title.'));
    back('a cell write of a variable', swap('  ENDMETHOD.\n\n  METHOD add_card.', '    mt_cards[ 1 ]-avatar_color = ls_card-title.\n  ENDMETHOD.\n\n  METHOD add_card.'));
    back('APPEND INITIAL LINE', swap('  ENDMETHOD.\n\n  METHOD add_card.', '    APPEND INITIAL LINE TO mt_cards.\n  ENDMETHOD.\n\n  METHOD add_card.'));
    // filled by something the class cannot see: as before
    back('a SELECT', swap('  ENDMETHOD.\n\n  METHOD add_card.', '    SELECT id, title, avatar_color FROM zcards APPENDING CORRESPONDING FIELDS OF TABLE @mt_cards.\n  ENDMETHOD.\n\n  METHOD add_card.'));
    back('a method result', swap('  ENDMETHOD.\n\n  METHOD add_card.', '    mt_cards = zcl_cards=>read( ).\n  ENDMETHOD.\n\n  METHOD add_card.'));
    back('MOVE-CORRESPONDING', swap('  ENDMETHOD.\n\n  METHOD add_card.', '    MOVE-CORRESPONDING zcl_cards=>read( ) TO mt_cards KEEPING TARGET LINES.\n  ENDMETHOD.\n\n  METHOD add_card.'));
    back('a CHANGING argument', swap('  ENDMETHOD.\n\n  METHOD add_card.', '    zcl_cards=>enrich( CHANGING ct_cards = mt_cards ).\n  ENDMETHOD.\n\n  METHOD add_card.'));
    back('a parameter of that name', swap('    METHODS add_card.', '    METHODS add_card IMPORTING mt_cards TYPE string_table OPTIONAL.'));
  });
}
