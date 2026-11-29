/*
 * --cache: a class judged against its superclass, the entries a run did not
 * look at, and the fingerprint of the linter's own code in the context. From
 * the 2026-10-08 plumbing audit. See test/review/README.md for the harness.
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cacheable, saveCache, loadCache, cacheContext, linterFingerprint } from '../../lib/cache.mjs';

export default function ({ section, assert, f, FIX, tempDir, checkAbapSource }) {
  const opts = { render: false };
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, cwd) => {
    const r = cp.spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: ENV });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };

  section('--cache judges a class against its superclass, and re-judges it when that changes', () => {
    const dir = tempDir('a2ui5-audit-cache-');
    const base = 'CLASS zcl_base DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
      + '    CONSTANTS: BEGIN OF cs_event, popup_close TYPE string VALUE `POPUP_CLOSE`, END OF cs_event.\n'
      + 'ENDCLASS.\n\nCLASS zcl_base IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n  ENDMETHOD.\nENDCLASS.\n';
    const baseless = base.replace(/ {4}CONSTANTS: BEGIN OF cs_event.*\n/, '');
    const child = 'CLASS zcl_child DEFINITION PUBLIC INHERITING FROM zcl_base.\n  PUBLIC SECTION.\n    METHODS z2ui5_if_app~main REDEFINITION.\nENDCLASS.\n\n'
      + 'CLASS zcl_child IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
      + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
      + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
      + '        )->ele( `Page` )->tag( `Button` )->a( n = `text` v = `Close` )->a( n = `press` v = client->_event( cs_event-popup_close ) ).\n'
      + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
    const B = path.join(dir, 'zcl_base.clas.abap');
    const C = path.join(dir, 'zcl_child.clas.abap');
    const ARGS = ['.', '--no-render', '--no-config', '--cache', '--json'];
    const wired = () => {
      const r = run(ARGS, dir);
      const doc = JSON.parse(r.out);
      return doc.results.find((x) => x.file.endsWith('zcl_child.clas.abap')).findings.some((x) => x.type === 'frontend-action-as-backend-event');
    };
    fs.writeFileSync(B, base);
    fs.writeFileSync(C, child);
    assert(!wired(), 'the inherited cs_event is the class\'s own constant - no finding');
    fs.writeFileSync(B, baseless);
    assert(wired(), 'the superclass loses its cs_event: the CACHED subclass is judged again and reports the wire');

    // a run that misses only the subclass still knows the superclass
    fs.rmSync(path.join(dir, '.abap2ui5lintcache'));
    assert(wired(), 'cold: reported');
    fs.appendFileSync(C, '* touched\n');
    assert(wired(), 'only the subclass changed: the class index still holds the (cached) superclass');
  });

  section('the cache keeps the entries of files the run did not look at, drops gone ones, and not docModels', () => {
    const dir = tempDir('a2ui5-audit-cache2-');
    fs.copyFileSync(f('good.clas.abap'), path.join(dir, 'a.clas.abap'));
    fs.copyFileSync(f('broken.clas.abap'), path.join(dir, 'b.clas.abap'));
    const ARGS = ['--no-render', '--no-config', '--cache', '--json'];
    const stored = () => Object.keys(JSON.parse(fs.readFileSync(path.join(dir, '.abap2ui5lintcache'), 'utf8')).files).map((k) => path.basename(k)).sort().join();
    run(['a.clas.abap', ...ARGS], dir);
    run(['b.clas.abap', ...ARGS], dir);
    assert(stored() === 'a.clas.abap,b.clas.abap', `a run over b keeps a's entry (${stored()})`);
    fs.rmSync(path.join(dir, 'a.clas.abap'));
    run(['b.clas.abap', ...ARGS], dir);
    assert(stored() === 'b.clas.abap', `an entry whose file is gone is dropped (${stored()})`);

    const file = path.join(dir, 'unit.json');
    saveCache(file, 'ctx', { [path.join(dir, 'b.clas.abap')]: { hash: 'new', result: {} } },
      { [path.join(dir, 'b.clas.abap')]: { hash: 'old', result: {} }, [path.join(dir, 'gone.clas.abap')]: { hash: 'x', result: {} } });
    const back = loadCache(file, 'ctx');
    assert(Object.keys(back).length === 1 && back[path.join(dir, 'b.clas.abap')].hash === 'new', 'saveCache: this run wins, a gone file is dropped');

    const r = checkAbapSource(fs.readFileSync(f('good.clas.abap'), 'utf8'), opts);
    assert('docModels' in r && !('docModels' in cacheable(r)), 'cacheable( ) drops the per-document models with the documents');
  });

  section('the cache context carries a fingerprint of the linter\'s own code', () => {
    const fp = linterFingerprint();
    assert(/^[0-9a-f]{64}$/.test(fp) && linterFingerprint() === fp, 'one sha-256 per process');
    const store = { version: '1', snapshot: '1.152.0', options: {} };
    assert(cacheContext(store) === cacheContext(store), 'the context is stable within a run');
    const dir = tempDir('a2ui5-audit-cache3-');
    fs.copyFileSync(f('broken.clas.abap'), path.join(dir, 'b.clas.abap'));
    const ARGS = ['b.clas.abap', '--no-render', '--no-config', '--cache', '--json'];
    const first = JSON.parse(run(ARGS, dir).out).problems;
    // a cache written by other code: same version, same settings, another context
    const cacheFile = path.join(dir, '.abap2ui5lintcache');
    const raw = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    for (const e of Object.values(raw.files)) e.result.findings = [];
    raw.context = 'written-by-another-build';
    fs.writeFileSync(cacheFile, JSON.stringify(raw));
    assert(JSON.parse(run(ARGS, dir).out).problems === first, 'a cache from another build of the linter is not replayed');
  });
}
