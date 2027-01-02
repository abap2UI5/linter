/*
 * State an app keeps in the ABAP session across two roundtrips (2027-01): a
 * CLASS-DATA attribute filled on init and read by an event, an ENQUEUE lock
 * one roundtrip takes and a later event releases. A stateless roundtrip is a
 * session of its own, so both are gone - and the transpiled backend, one
 * process, keeps a static attribute and shows nothing.
 *
 * samples-controls declares no CLASS-DATA in an app, so the rule was also
 * run over its 690 classes with every DATA made CLASS-DATA: 817 findings in
 * 135 classes, the sampled ones each a value one roundtrip sets and another
 * reads (the edit backup of apps 313 to 337).
 *
 * Fixture: test/fixtures/sessionstate.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'node:fs';

const RULE = 'session-state-lost';

export default async function ({ section, assert, f, checkAbapSource }) {
  const src = fs.readFileSync(f('sessionstate.clas.abap'), 'utf8');
  const of = (text) => checkAbapSource(text, { render: false }).findings.filter((x) => x.type === RULE);
  const names = (text) => of(text).map((x) => x.member).sort().join();
  const ALL = 'ENQUEUE_EZORDER,go_api,gs_order,gt_items,gv_page,gv_selected';
  const without = (...gone) => ALL.split(',').filter((n) => !gone.includes(n)).join();
  const edit = (from, to) => {
    if (!src.includes(from)) throw new Error(`the fixture no longer holds: ${from}`);
    return names(src.replace(from, () => to));
  };

  section('session-state-lost: a static attribute and a lock another roundtrip expects', () => {
    const got = of(src);
    assert(names(src) === ALL, `the five attributes and the lock, each once (${names(src)})`);
    const order = got.find((x) => x.member === 'gs_order');
    assert(order?.severity === 'warning' && src.split('\n')[order.line - 1].trim() === 'UPDATE zorder FROM @gs_order.', `read in a helper of the SAVE event (line ${order?.line})`);
    assert(/filled in check_on_init\( \) and read here in another roundtrip/.test(order?.message ?? ''), `the message names where it was filled (${order?.message})`);
    assert(/filled in the event SELECT/.test(got.find((x) => x.member === 'gv_selected')?.message ?? ''), 'filled by one event, read by another');
    const lock = got.find((x) => x.member === 'ENQUEUE_EZORDER');
    assert(/until the event SAVE releases it/.test(lock?.message ?? ''), `the lock names its release (${lock?.message})`);
  });

  section('session-state-lost: silent where the session is kept or the value is there', () => {
    assert(names(src.replace('    on_init( ).\n', () => '    client->set_session_stateful( ).\n')) === '', 'a stateful app');
    assert(names(src.replace('zcl_session_state DEFINITION PUBLIC.', () => 'zcl_session_state DEFINITION PUBLIC INHERITING FROM zcl_base.')) === '', 'a class whose ancestor may keep it');
    assert(names(src.replaceAll('CLASS-DATA', 'DATA')) === 'ENQUEUE_EZORDER', 'instance attributes');
    assert(edit('      WHEN `NEXT`.\n', '      WHEN `NEXT`.\n        IF gv_page = 0.\n          gv_page = 1.\n        ENDIF.\n') === without('gv_page'), 'filled again in the event that reads it');
    assert(edit('        gv_page = gv_page + 1.\n', '        CLEAR gv_page.\n        gv_page = gv_page + 1.\n') === without('gv_page'), 'cleared first: it counts from zero');
    assert(edit('        gv_page = gv_page + 1.\n', '        gv_page = gv_page + 1.\n        CLEAR gv_page.\n') === ALL, 'cleared afterwards');
    assert(edit('CLASS-DATA gv_page TYPE i.', 'CLASS-DATA gv_page TYPE i VALUE 1.') === without('gv_page'), 'a start value every session has');
    assert(edit('    gv_system = sy-sysid.\n', '    gv_system = sy-sysid.\n    SELECT * FROM zitem INTO TABLE @gt_items.\n') === without('gt_items'), 'filled before the dispatch');
    assert(edit('      WHEN `SAVE`.\n', '      WHEN `SAVE`.\n        on_init( ).\n') === without('gs_order', 'ENQUEUE_EZORDER'), 'a helper the event calls fills it');
    assert(edit('      WHEN `SAVE`.\n', '      WHEN `SAVE`.\n        zcl_session_state=>on_init( ).\n') === 'gv_selected', 'a filling method called in a way the rule does not follow');
    assert(edit('      WHEN `SAVE`.\n', '      WHEN `SAVE`.\n        zcl_api=>read( IMPORTING order = gs_order ).\n') === without('gs_order'), 'another class fills it');
    assert(edit('    METHODS save.\n', '    METHODS save.\n  PUBLIC SECTION.\n').includes('gs_order'), 'the section of an unrelated method does not matter');
  });
}
