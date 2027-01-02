/*
 * A table column that sorts or filters by a field the rows do not have
 * (2027-01). `sortProperty = Name` over rows whose field is NAME is the same
 * leftover of a port as a sorter in a binding info, and the rule that reports
 * that one looked into binding infos only.
 *
 * What UI5 1.154 does with it, on three rows of a sap.ui.table.Table and of a
 * TreeTable, calling Column.sort( ) and Column.filter( ): both sort directions
 * leave the rows in model order, and a filter leaves none - `a` and `!=zz`
 * alike. With the right name both work. Nothing is logged.
 *
 * Fixture: test/fixtures/columnsort.clas.abap. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';

const RULE = 'unknown-sorter-or-filter-path';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('columnsort.clas.abap'), 'utf8');
  const of = (text) => checkAbapSource(text, { render: false }).findings.filter((x) => x.type === RULE);
  const show = (list) => list.map((x) => `${x.line}:${x.member}:${x.value}`).join(' | ') || 'none';

  section('unknown-sorter-or-filter-path: the sortProperty and filterProperty of a table column', () => {
    const got = of(src);
    assert(got.map((x) => `${x.member}=${x.value}`).join() === 'sortProperty=Name,filterProperty=Name,sortProperty=CURRENCY,filterProperty=FILTER_BY_NAME',
      `four properties; not a field of the row, a wired sort, a DDIC row (${show(got)})`);
    const [sort, filter, unknown] = got;
    assert(sort.control === 'sap.ui.table.Column' && sort.suggestion === 'NAME' && sort.context === '/MT_ROWS' && !unknown.suggestion, 'the control, the rows, the letter case');
    assert(sort.message === 'sap.ui.table.Column sortProperty reads {Name}, and the rows of {/MT_ROWS} have no such field — sorting by this column changes nothing; no error, no log — did you mean NAME?', `the message (${sort.message})`);
    assert(/filterProperty reads \{Name\}.* — filtering by this column leaves no row, whatever the user enters/.test(filter.message), `the filter's (${filter.message})`);
  });

  section('unknown-sorter-or-filter-path: a column name that is no plain field', () => {
    assert(src.includes('v = `CURRENCY`'), 'premise: the column the variants replace');
    for (const [value, n] of [['`other>NAME`', 3], ['client->_bind( mv_sort )', 3], ['get_field( )', 3], ['``', 3]]) {
      const got = of(src.replace('v = `CURRENCY`', `v = ${value}`));
      assert(got.length === n, `${value}: ${n} findings (${show(got)})`);
    }
  });
}
