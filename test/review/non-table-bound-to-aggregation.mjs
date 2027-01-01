/*
 * An aggregation bound to something that is no table (2027-01).
 * `items = client->_bind( name )` with `name TYPE string`, or bound to the
 * structure instead of the table in it: the view loads, nothing is logged,
 * and the list is empty - or, for a string, has one empty item per
 * character, and for a structure one per field (JSONListBinding.update
 * walks whatever it is given with `for … in`). Neither gate said a word;
 * collection-bound-to-property has always reported the mirror.
 *
 * The rule asks the DECLARATION, not the shape: a '' in the shape is also
 * what an undeclared variable and an alias of another class's type come out
 * as, so the reconstructor keeps the fields declared as a single value
 * beside it (`__scalars`). Not judged: a structure with a table or a
 * structure in it (a tree binding's root, a map of rows), a type the source
 * does not show, a `json = abap_true` bind (samples-controls demo 002 fills
 * a List from a JSON string - the one finding the first version had on the
 * corpus, and a wrong one), a named model, a 0..1 aggregation.
 *
 * Fixture: test/fixtures/nontableaggregation.clas.abap. See
 * test/review/README.md for the harness.
 */
import fs from 'fs';

const RULE = 'non-table-bound-to-aggregation';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('nontableaggregation.clas.abap'), 'utf8');
  const result = checkAbapSource(src, { render: false });
  const got = result.findings.filter((x) => x.type === RULE);
  const show = () => got.map((x) => `${x.line}:${x.value}(${x.found})`).join(' | ') || 'none';
  const by = (value) => got.find((x) => x.value === value);

  section('non-table-bound-to-aggregation: a single value, a flat structure', () => {
    const text = by('/MV_TIP');
    assert(text?.found === 'value' && text.severity === 'error' && text.control === 'sap.m.List' && text.member === 'items',
      `a string (${show()})`);
    assert(/sap\.m\.List items is an aggregation but \{\/MV_TIP\} is a single value, not a table — no child is created \(for a string: one empty child per character\); bind the table/.test(text?.message ?? ''),
      `the message says what UI5 does with it (${text?.message})`);
    assert(by('/MV_COUNT')?.found === 'value', `a number (${show()})`);
    const flat = by('/MS_FLAT');
    assert(flat?.found === 'structure' && /is a structure, not a table — UI5 makes one child per FIELD of it/.test(flat.message),
      `a structure of single values (${flat?.message})`);
    assert(by('/MV_NAMED')?.found === 'value', `a type name that stands for a built-in (${show()})`);
    assert(by('NAME')?.found === 'value', `a field of the row, as a nested aggregation's path in complex syntax (${show()})`);
  });

  section('non-table-bound-to-aggregation: a table, and what the source does not show', () => {
    assert(got.length === 5, `five findings, nothing else (${show()})`);
    for (const [root, why] of [
      ['MT_ALIAS', 'an alias of a type another class owns'],
      ['MT_RANGE', 'a RANGE OF table'],
      ['MT_DDIC', 'a DDIC table type'],
      ['MT_STRINGS', 'a string_table'],
      ['MS_TREE', 'a structure with a table in it - a tree binding\'s root'],
      ['MS_MIXED', 'a structure with a field of an unknown type'],
      ['MV_JSON', 'a string bound with json = abap_true'],
      ['MT_SORTED', 'a SORTED TABLE'],
      ['SUBS', 'a nested table of the row'],
      ['TAGS', 'a nested inline table of the row'],
    ]) {
      assert(!got.some((x) => x.value.replace(/^\//, '') === root), `${why} is not reported (${show()})`);
    }
    // the List's tooltip is an aggregation too - 0..1, with a string alt type: a property binding
    assert(!got.some((x) => x.member === 'tooltip'), `a 0..1 aggregation bound to a string is a property binding (${show()})`);
    assert(!result.notes.some((n) => /MT_RANGE|mt_range/.test(n.text ?? n)), 'a RANGE OF declaration is read: no "has no DATA declaration" note');
  });
}
