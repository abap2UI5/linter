/*
 * event-parameter-too-new - one finding per event read (2026-12, from a
 * samples-controls app reading four modifier keys in each of three press
 * handlers: twelve findings at three positions). See test/review/README.md
 * for the harness.
 *
 * The read is one `_event( )` call; the parameters it hands back that the
 * floor does not have are one decision about it. The finding is keyed on
 * the first of them, lists all in `params`, and absorbs the per-parameter
 * entries a baseline written before holds (test/fixtures/eventparamread.clas.abap).
 */
import fs from 'fs';
import { applyBaseline, buildBaseline } from '../../lib/baseline.mjs';

const RULE = 'event-parameter-too-new';

export default async function ({ section, assert, f, tempDir, checkAbapSource }) {
  const opts = { render: false };
  const src = fs.readFileSync(f('eventparamread.clas.abap'), 'utf8');
  const findings = () => checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);

  section('event-parameter-too-new: the parameters of one read are one finding', () => {
    const got = findings();
    const show = got.map((x) => `${x.control}.${x.member}[${(x.params ?? []).map((p) => p.name)}]`).join() || 'none';
    assert(got.length === 2, `the modifier keys once, searchButtonPressed once, the in-floor read not at all (${show})`);
    const keys = got.find((x) => x.control === 'sap.tnt.NavigationListItem');
    assert(keys?.member === 'ctrlKey' && keys.event === 'press' && keys.since === '1.137'
      && JSON.stringify(keys.params.map((p) => p.name)) === '["ctrlKey","shiftKey","altKey","metaKey"]',
      `keyed on the first in read order, all four listed, item (no @since) left out (${show})`);
    assert(['ctrlKey', 'shiftKey', 'altKey', 'metaKey'].every((n) => keys.message.includes(`$parameters>/${n}`)) && /are @since 1\.137/.test(keys.message),
      `one sentence names them all (${keys?.message})`);
    const one = got.find((x) => x.control === 'sap.m.SearchField');
    assert(one?.member === 'searchButtonPressed' && /the event parameter \$parameters>\/searchButtonPressed is @since 1\.114/.test(one.message),
      `a single parameter keeps its sentence and its key (${one?.message})`);
  });

  section('event-parameter-too-new: a baseline written per parameter still matches the collapsed finding', () => {
    const dir = tempDir('a2l-epread-');
    const file = `${dir}/x.clas.abap`;
    fs.writeFileSync(file, src);
    const now = buildBaseline([{ file, findings: findings() }], dir);
    assert([...now.keys()].some((k) => k.endsWith('|event-parameter-too-new|sap.tnt.NavigationListItem|ctrlKey|')) && now.size === 2,
      `the new baseline holds one entry per read (${[...now.keys()].join(' ; ')})`);
    const legacy = new Map([
      ...['ctrlKey', 'shiftKey', 'altKey', 'metaKey'].map((n) => [`x.clas.abap|event-parameter-too-new|sap.tnt.NavigationListItem|${n}|`, 1]),
      ['x.clas.abap|event-parameter-too-new|sap.m.SearchField|searchButtonPressed|', 1],
    ]);
    const results = [{ file, findings: findings() }];
    const applied = applyBaseline(results, legacy, dir);
    assert(applied.stale.length === 0 && results[0].findings.length === 0 && applied.suppressed === 2,
      `the four old entries are one finding's, nothing stale, nothing new (${applied.stale.map((s) => s.key).join()} / ${results[0].findings.length})`);
    const short = new Map([['x.clas.abap|event-parameter-too-new|sap.tnt.NavigationListItem|shiftKey|', 1]]);
    const again = [{ file, findings: findings() }];
    const partial = applyBaseline(again, short, dir);
    assert(again[0].findings.length === 2 && partial.stale.length === 1,
      'an entry for a later parameter alone does not suppress the read, and stays stale');
  });
}
