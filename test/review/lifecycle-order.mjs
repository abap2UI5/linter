/*
 * A lifecycle branch behind check_on_navigated( ) (2027-01). The abap2UI5
 * documentation puts check_on_init( ) first in the chain and says why; the
 * chain written the other way round was not reported: the init branch is dead
 * on every roundtrip, and the class shows its screen without the setup.
 *
 * The implication is the framework's own: every factory of
 * z2ui5_cl_ui5_action that leads to an instance's first main( ) sets
 * check_on_navigated, and the interface states it for check_on_init( ) and
 * check_on_nav_back( ).
 *
 * Fixture: test/fixtures/lifecycleorder.clas.abap - the lines to report carry
 * a `" reported` comment. See test/review/README.md for the harness.
 */
import fs from 'node:fs';

const RULE = 'unreachable-lifecycle-branch';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('lifecycleorder.clas.abap'), 'utf8');
  const of = (source) => checkAbapSource(source, { render: false }).findings.filter((x) => x.type === RULE);
  const main = (body) => of(src.replace(/(METHOD z2ui5_if_app~main\.)[\s\S]*?(ENDMETHOD)/, `$1\n${body}\n$2`).replace(/METHOD guard[\s\S]*?(?=METHOD view_display)/, ''));

  section(`${RULE}: behind the chain, its ELSE and a block that leaves`, () => {
    const got = of(src);
    const want = src.split('\n').flatMap((line, i) => (/" reported/.test(line) ? [i + 1] : []));
    assert(want.length === 4 && got.map((x) => x.line).sort((a, b) => a - b).join() === want.join(),
      `exactly the marked lines (want ${want.join()}, got ${got.map((x) => `${x.line}:${x.member}`).join(' | ') || 'none'})`);
    assert(got.every((x) => x.severity === 'warning' && !x.fixes), 'a warning without a fix');
    assert(got.filter((x) => x.member === 'check_on_nav_back').length === 1, 'check_on_nav_back( ) implies navigated as well');
    assert(/^check_on_init\( \) is asked where check_on_navigated\( \) has already taken the roundtrip/.test(got[0]?.message ?? ''), `the message (${got[0]?.message})`);
  });

  section(`${RULE}: the spellings of one question`, () => {
    const order = (a, b) => main(`IF ${a}.\n view_display( ).\nELSEIF ${b}.\n user = \`X\`.\nENDIF.`).length;
    assert(order('client->check_on_navigated( ) = abap_true', 'client->check_on_init( ) IS NOT INITIAL') === 1, '= abap_true, IS NOT INITIAL');
    assert(order('client->check_on_navigated( ) OR client->check_on_init( )', 'client->check_on_init( )') === 1, 'navigated beside an OR still covers');
    assert(order('( client->check_on_navigated( ) AND user = `A` ) OR user = `B`', 'client->check_on_init( )') === 0, 'a condition in parentheses is not read');
    assert(order('client->check_on_navigated( )', 'client->check_on_init( ) = abap_false') === 0, 'the negated question can be true');
    assert(order('client->check_on_navigated( )', 'other->check_on_init( )') === 0, 'another object with a method of that name');
    assert(main('TRY.\n IF client->check_on_navigated( ).\n  view_display( ).\n  RETURN.\n ENDIF.\nCATCH cx_root.\n IF client->check_on_init( ).\n  user = `X`.\n ENDIF.\nENDTRY.').length === 0, 'a CATCH is reached from inside the navigated branch');
  });
}
