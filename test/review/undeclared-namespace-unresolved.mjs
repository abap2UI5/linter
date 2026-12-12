/*
 * undeclared-namespace - a declaration the reconstructor cannot read counts
 * as declared (2026-12; the case was `xmlns:x` written with `v =
 * get_namespace( )` in test/fixtures/viewroot.clas.abap). See
 * test/review/README.md for the harness.
 *
 * Unknown is not missing: an `xmlns:p` whose value does not resolve declares
 * `p`, and an attribute whose NAME does not resolve may declare any prefix.
 * A prefix outside both stays reported (test/fixtures/unresolvedns.clas.abap).
 */
import fs from 'fs';

const RULE = 'undeclared-namespace';

export default async function ({ section, assert, f, checkAbapSource }) {
  const opts = { render: false };
  const of = (name) => checkAbapSource(fs.readFileSync(f(name), 'utf8'), opts).findings.filter((x) => x.type === RULE);
  const show = (got) => got.map((x) => `${x.member}@${x.line}`).join() || 'none';

  section('undeclared-namespace: an unresolved declaration declares, a missing one is still missing', () => {
    const got = of('unresolvedns.clas.abap');
    assert(got.length === 1 && got[0].member === 'f', `only f, which nothing declares (${show(got)})`);
    const root = of('viewroot.clas.abap');
    assert(root.length === 0, `xmlns:x = get_namespace( ) on a View root declares x (${show(root)})`);
  });

  section('undeclared-namespace: the unresolved declaration reaches only its own subtree', () => {
    const src = fs.readFileSync(f('unresolvedns.clas.abap'), 'utf8')
      .replace('                )->tag( n = `Grid` ns = `l`\n            )->end(\n', '            )->end(\n                )->tag( n = `Grid` ns = `l`\n');
    const got = checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
    assert(got.some((x) => x.member === 'l'), `l used beside the VBox that declares it, not inside, is reported (${show(got)})`);
  });
}
