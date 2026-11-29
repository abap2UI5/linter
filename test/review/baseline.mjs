/*
 * The baseline: which entries a run may call stale, what --update-baseline
 * keeps and writes, and keys that survive code moving. See
 * test/review/README.md for the harness.
 *
 *   - only an entry of a linted (or deleted) file can be stale, and
 *     --update-baseline on one file keeps every other file's entries: the
 *     2026-09-29 round, defects reported against the published 0.8.3 (a
 *     baseline that called every entry of an unlinted file stale)
 *   - baseline keys carry no source position: the 2026-10-08 plumbing audit
 *   - --update-baseline beside a machine format says its line on stderr: the
 *     second read of that audit (2026-10-08b)
 */
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import { applyBaseline, buildBaseline, loadBaseline, migrateKey } from '../../lib/baseline.mjs';

export default async function ({ section, assert, f, FIX, tempDir, checkAbapSource }) {
  const opts = { render: false };
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  // run(args, cwd) or run(args, { cwd, input, env }) - the sections below
  // came from files that spelled it either way
  const run = (args, where = {}) => {
    const { cwd, input, env = {} } = typeof where === 'string' ? { cwd: where } : where;
    const r = cp.spawnSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...ENV, ...env }, cwd, input });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };

  /* ── a baseline speaks for the files the run linted ───────────────── */

  section('only an entry of a linted (or deleted) file can be stale', () => {
    const dir = tempDir('a2l-base-');
    for (const n of ['abaprules.clas.abap', 'structure.clas.abap', 'wires.clas.abap']) fs.copyFileSync(f(n), path.join(dir, n));
    const bl = path.join(dir, 'abap2ui5lint-baseline.json');
    const base = ['--no-render', '--no-config', '--no-progress', '--baseline', bl];
    const entries = () => JSON.parse(fs.readFileSync(bl, 'utf8')).findings;
    const filesOf = (m) => [...new Set(Object.keys(m).map((k) => k.split('|')[0]))].sort();
    assert(run([dir, ...base, '--update-baseline']).code === 0, 'the whole directory is baselined');
    const all = entries();
    assert(filesOf(all).length === 3, `with entries for all three files (${filesOf(all).join(', ')})`);

    const one = run([path.join(dir, 'wires.clas.abap'), ...base]);
    assert(one.code === 0 && !/STALE/.test(one.out),
      `linting ONE file calls none of the other files' entries stale (${one.code}: ${one.out.split('\n').filter((l) => /STALE|stale/.test(l)).join(' | ')})`);
    const src = fs.readFileSync(path.join(dir, 'structure.clas.abap'), 'utf8');
    const piped = run(['--stdin', '--stdin-filename', path.join(dir, 'structure.clas.abap'), ...base], { input: src });
    assert(piped.code === 0 && !/STALE/.test(piped.out), `nor does --stdin (${piped.code}: ${piped.out.slice(-200)})`);

    // the one linted file lost its findings: ITS entries are stale, only its
    fs.copyFileSync(f('good.clas.abap'), path.join(dir, 'wires.clas.abap'));
    const stale = run([path.join(dir, 'wires.clas.abap'), ...base]);
    const staleLines = stale.out.split('\n').filter((l) => /! stale:/.test(l));
    assert(stale.code === 1 && staleLines.length > 0 && staleLines.every((l) => l.includes('wires.clas.abap|')),
      `the linted file's gone findings are stale and fail, no other file's (${stale.code}: ${staleLines.length} lines)`);
    const advisory = run([path.join(dir, 'wires.clas.abap'), ...base, '--advisory']);
    assert(advisory.code === 0 && /STALE/.test(advisory.out), `--advisory reports them and exits 0, as its help promises (${advisory.code})`);
    const never = run([path.join(dir, 'wires.clas.abap'), ...base, '--fail-on', 'never']);
    assert(never.code === 0, `so does --fail-on never (${never.code})`);
    const json = run([path.join(dir, 'wires.clas.abap'), ...base, '--json']);
    let doc = null;
    try { doc = JSON.parse(json.out); } catch { /* not json */ }
    assert(json.code === 1 && doc?.failing === 0 && doc?.baseline?.stale?.length === staleLines.length
      && doc.baseline.stale.every((e) => e.key.startsWith('wires.clas.abap|') && e.count > 0),
    `--json names why a run with failing: 0 exits 1 - the stale entries (${JSON.stringify(doc?.baseline)?.slice(0, 200)})`);
    assert(typeof doc?.baseline?.suppressed === 'number' && /abap2ui5lint-baseline\.json$/.test(doc?.baseline?.file ?? ''),
      'with the file and what it suppressed');

    // a file that is gone can never match again - stale in any run
    fs.rmSync(path.join(dir, 'abaprules.clas.abap'));
    fs.copyFileSync(f('wires.clas.abap'), path.join(dir, 'wires.clas.abap'));
    const gone = run([path.join(dir, 'wires.clas.abap'), ...base]);
    const goneLines = gone.out.split('\n').filter((l) => /! stale:/.test(l));
    assert(gone.code === 1 && goneLines.length > 0 && goneLines.every((l) => l.includes('abaprules.clas.abap|')),
      `an entry of a deleted file is stale even when another file was linted (${goneLines.length})`);
  });

  section('--update-baseline on one file keeps every other file\'s entries', () => {
    const dir = tempDir('a2l-base-');
    for (const n of ['abaprules.clas.abap', 'structure.clas.abap', 'wires.clas.abap']) fs.copyFileSync(f(n), path.join(dir, n));
    const bl = path.join(dir, 'abap2ui5lint-baseline.json');
    const base = ['--no-render', '--no-config', '--no-progress', '--baseline', bl];
    const entries = () => JSON.parse(fs.readFileSync(bl, 'utf8')).findings;
    run([dir, ...base, '--update-baseline']);
    const before = entries();
    const others = Object.entries(before).filter(([k]) => !k.startsWith('wires.clas.abap|'));
    fs.copyFileSync(f('good.clas.abap'), path.join(dir, 'wires.clas.abap'));
    assert(run([path.join(dir, 'wires.clas.abap'), ...base, '--update-baseline']).code === 0, 'the one file is re-baselined');
    const after = entries();
    assert(others.every(([k, n]) => after[k] === n), `every other file's entries are kept, counts included (${others.length})`);
    assert(!Object.keys(after).some((k) => k.startsWith('wires.clas.abap|')), 'and the updated file\'s entries are what it now has - none');
    assert(run([dir, ...base]).code === 0, 'the whole directory is green against the updated file');
    // an update over the directory drops the entries of a deleted file
    fs.rmSync(path.join(dir, 'abaprules.clas.abap'));
    run([dir, ...base, '--update-baseline']);
    assert(!Object.keys(entries()).some((k) => k.startsWith('abaprules.clas.abap|')), 'an update drops the entries of a file that is gone');
  });

  section('baseline keys carry no source position', () => {
    const dir = tempDir('a2ui5-audit-bl-');
    const file = path.join(dir, 'x.clas.abap');
    const src = fs.readFileSync(f('rowpaths.clas.abap'), 'utf8');
    fs.writeFileSync(file, src);
    const check = (s) => [{ file, findings: checkAbapSource(s, opts).findings }];
    const before = check(src);
    const dkt = before[0].findings.find((x) => x.type === 'default-key-table');
    assert(dkt && !('dedupe' in dkt) && dkt.value === undefined, 'default-key-table: no offset in value, no dedupe field left on the finding');
    const baseline = buildBaseline(before, dir);
    assert([...baseline.keys()].includes('x.clas.abap|default-key-table||t_flights|'), `the key is line-free (${[...baseline.keys()].join(' ; ')})`);

    const moved = `* a line inserted above everything\n${src}`;
    fs.writeFileSync(file, moved);
    const after = check(moved);
    const applied = applyBaseline(after, baseline, dir);
    assert(applied.stale.length === 0 && after[0].findings.length === 0,
      `a line inserted above: still suppressed, nothing stale (${applied.stale.map((s) => s.key).join()} / ${after[0].findings.map((x) => x.type).join()})`);

    // a baseline written before: the offset in the key
    const legacy = new Map([...baseline].map(([k, n]) => [k.replace(/\|default-key-table\|\|t_flights\|$/, '|default-key-table||t_flights|349'), n]));
    const again = check(moved);
    const old = applyBaseline(again, legacy, dir);
    assert(old.stale.length === 0 && again[0].findings.length === 0, 'an old key with an offset still matches, wherever the code moved');
    const blFile = path.join(dir, 'bl.json');
    fs.writeFileSync(blFile, JSON.stringify({ findings: { 'x.clas.abap|default-key-table||t_flights|349': 1, 'x.clas.abap|default-key-table||t_flights|12': 1 } }));
    assert(loadBaseline(blFile).get('x.clas.abap|default-key-table||t_flights|') === 2, 'loadBaseline migrates old keys, adding up their counts');
    assert(migrateKey('a|trailing-whitespace||17|3') === 'a|trailing-whitespace|||3', 'a line number in member is dropped too');
    assert(migrateKey('a|unknown-binding-path|sap.m.Text|text|CARID') === 'a|unknown-binding-path|sap.m.Text|text|CARID'
      && migrateKey('a|invalid-property-value|sap.m.Input|maxLength|12') === 'a|invalid-property-value|sap.m.Input|maxLength|12',
      'another rule\'s key - a number in it included - is left alone');
    assert(migrateKey('a|non-released-api||abap2UI5-ext|z2ui5_cl_util') === 'a|non-released-api||abap2UI5-ext|z2ui5_cl_util',
      'a moved object baselined under abap2UI5-ext keeps its key (the repository carries that name again)');
    assert(migrateKey('a|non-released-api||abap2UI5-obsolet|z2ui5_cl_util') === 'a|non-released-api||abap2UI5-ext|z2ui5_cl_util',
      'a moved object baselined under abap2UI5-obsolet is matched under abap2UI5-ext');
    assert(migrateKey('a|non-released-api||src/99/02|z2ui5_cl_pop_to_confirm') === 'a|non-released-api||abap2UI5-ext|z2ui5_cl_pop_to_confirm'
      && migrateKey('a|non-released-api||src/99|z2ui5_cl_xml_view') === 'a|non-released-api||abap2UI5-ext|z2ui5_cl_xml_view',
      'a frozen object baselined under its src/99 package is matched under abap2UI5-ext, where it moved');
    assert(migrateKey('a|non-released-api||src/99|z2ui5_cl_http_handler') === 'a|non-released-api||src/99|z2ui5_cl_http_handler',
      'a src/99 key of an object that was deleted, not moved, is left alone');
  });

  /* ── --update-baseline beside a machine format ────────────────────── */

  section('--update-baseline --format json keeps stdout for the machine', () => {
    const dir = tempDir('a2l-baselinejson-');
    fs.copyFileSync(f('abaprules.clas.abap'), path.join(dir, 'abaprules.clas.abap'));
    const json = run(['abaprules.clas.abap', '--no-render', '--no-config', '--no-progress', '--update-baseline', '--format', 'json'], dir);
    assert(json.code === 0 && json.out === '' && /baseline: wrote \d+ finding/.test(json.err), `the line is on stderr (stdout ${JSON.stringify(json.out.slice(0, 60))})`);
    const plain = run(['abaprules.clas.abap', '--no-render', '--no-config', '--no-progress', '--update-baseline'], dir);
    assert(/baseline: wrote \d+ finding/.test(plain.out), 'stylish: it IS the report, on stdout');
  });
}
